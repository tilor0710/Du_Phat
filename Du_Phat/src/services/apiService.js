import api from "../config/api.js";

const makeId = (prefix) => {
  const randomPart =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}${randomPart.replaceAll("-", "")}`;
};

const getById = async (collection, id) => {
  try {
    const response = await api.get(
      `/${collection}/${encodeURIComponent(String(id))}`,
    );
    return response.data;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
};

const restoreStock = async (changedProducts, originalError) => {
  const rollbackResults = await Promise.allSettled(
    changedProducts.map(({ productId, originalStock }) =>
      api.patch(`/products/${encodeURIComponent(productId)}`, {
        stockQuantity: originalStock,
      }),
    ),
  );
  const rollbackErrors = rollbackResults
    .filter((result) => result.status === "rejected")
    .map((result) => result.reason.message);

  if (rollbackErrors.length) {
    throw new Error(
      `${originalError.message} Không thể hoàn tác tồn kho: ${rollbackErrors.join("; ")}`,
    );
  }
};

const withStockRollback = async (changes, commit) => {
  const attemptedChanges = [];
  try {
    for (const change of changes) {
      attemptedChanges.push(change);
      await api.patch(`/products/${encodeURIComponent(change.productId)}`, {
        stockQuantity: change.nextStock,
      });
    }
    return await commit();
  } catch (error) {
    if (attemptedChanges.length) await restoreStock(attemptedChanges, error);
    throw error;
  }
};

export const fetchUsers = async (params = {}) => {
  const response = await api.get("/users", { params });
  return response.data;
};

export const fetchUserById = async (userId) => getById("users", userId);

export const loginUserApi = async (username, password) => {
  const users = await fetchUsers({ username });
  const user = users.find(
    (candidate) =>
      candidate.username === username && candidate.password === password,
  );
  if (!user) throw new Error("Tên đăng nhập hoặc mật khẩu không chính xác.");
  if (user.status === "LOCKED")
    throw new Error("Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.");
  return user;
};

export const registerUserApi = async ({
  fullName,
  username,
  password,
} = {}) => {
  if (
    typeof fullName !== "string" ||
    !fullName.trim() ||
    typeof username !== "string" ||
    !username.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    throw new Error("Vui lòng nhập đầy đủ thông tin tài khoản.");
  }

  const users = await fetchUsers();
  if (
    users.some(
      (user) =>
        String(user.username).toLocaleLowerCase() ===
        username.toLocaleLowerCase(),
    )
  ) {
    throw new Error("Tên đăng nhập đã tồn tại.");
  }

  const user = {
    id: makeId("u"),
    fullName,
    username,
    password,
    role: "USER",
    status: "ACTIVE",
  };
  const response = await api.post("/users", user);
  return response.data;
};

export const updateUserStatusApi = async (userId, status) => {
  const user = await fetchUserById(userId);
  if (!user || user.role !== "USER")
    throw new Error("Không tìm thấy tài khoản khách hàng.");
  if (!["ACTIVE", "LOCKED"].includes(status))
    throw new Error("Trạng thái tài khoản không hợp lệ.");

  const response = await api.patch(
    `/users/${encodeURIComponent(String(userId))}`,
    { status },
  );
  return response.data;
};

export const fetchProducts = async (params = {}) => {
  const response = await api.get("/products", { params });
  return response.data;
};

export const fetchProductById = async (productId) =>
  getById("products", productId);

export const createProductApi = async (product) => {
  const products = await fetchProducts();
  const duplicate = products.some(
    (item) =>
      String(item.id) === String(product.id) ||
      String(item.code).toLocaleLowerCase() ===
        String(product.code).toLocaleLowerCase(),
  );
  if (duplicate) throw new Error("Mã hoặc ID sản phẩm đã tồn tại.");

  const response = await api.post("/products", product);
  return response.data;
};

export const updateProductApi = async (productId, changes) => {
  const product = await fetchProductById(productId);
  if (!product) throw new Error("Không tìm thấy sản phẩm.");

  const nextCode = changes.code ?? product.code;
  const products = await fetchProducts();
  const duplicateCode = products.some(
    (item) =>
      String(item.id) !== String(productId) &&
      String(item.code).toLocaleLowerCase() ===
        String(nextCode).toLocaleLowerCase(),
  );
  if (duplicateCode) throw new Error("Mã sản phẩm đã tồn tại.");

  const response = await api.patch(
    `/products/${encodeURIComponent(String(productId))}`,
    changes,
  );
  return response.data;
};

export const deleteProductApi = async (productId) => {
  const orders = await fetchOrders();
  if (
    orders.some((order) =>
      order.items?.some((item) => String(item.productId) === String(productId)),
    )
  ) {
    throw new Error("Sản phẩm đã có trong đơn hàng, không thể xoá.");
  }

  const product = await fetchProductById(productId);
  if (!product) throw new Error("Không tìm thấy sản phẩm.");
  await api.delete(`/products/${encodeURIComponent(String(productId))}`);
  return product;
};

export const fetchOrders = async (userId = "") => {
  const params = userId ? { userId: String(userId) } : {};
  const response = await api.get("/orders", { params });
  return response.data;
};

export const fetchOrderById = async (orderId, userId = "") => {
  const order = await getById("orders", orderId);
  if (!order || (userId && String(order.userId) !== String(userId)))
    return null;
  return order;
};

export const createOrderApi = async ({
  userId,
  customerName,
  phone,
  address,
  items,
} = {}) => {
  const user = await fetchUserById(userId);
  if (!user || user.role !== "USER" || user.status !== "ACTIVE") {
    throw new Error("Tài khoản không thể đặt hàng.");
  }
  if (!Array.isArray(items))
    throw new Error("Đơn hàng phải có ít nhất một sản phẩm.");

  const quantities = new Map();
  for (const item of items) {
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0)
      throw new Error("Số lượng đặt không hợp lệ.");
    const productId = String(item.productId);
    const totalQuantity = (quantities.get(productId) || 0) + quantity;
    if (!Number.isSafeInteger(totalQuantity))
      throw new Error("Số lượng đặt không hợp lệ.");
    quantities.set(productId, totalQuantity);
  }

  const products = await Promise.all(
    [...quantities.keys()].map((id) => fetchProductById(id)),
  );
  let subtotal = 0;
  const orderItems = [...quantities.entries()].map(
    ([productId, quantity], index) => {
      const product = products[index];
      if (!product || product.status !== "ACTIVE") {
        throw new Error(`Sản phẩm ${productId} hiện không được kinh doanh.`);
      }
      if (product.stockQuantity < quantity) {
        throw new Error(
          `Sản phẩm "${product.name}" chỉ còn ${product.stockQuantity} trong kho.`,
        );
      }

      const lineTotal = product.price * quantity;
      if (
        !Number.isSafeInteger(lineTotal) ||
        !Number.isSafeInteger(subtotal + lineTotal)
      ) {
        throw new Error("Tổng tiền đơn hàng vượt giới hạn hợp lệ.");
      }
      subtotal += lineTotal;
      return { product, productId, quantity };
    },
  );

  if (!orderItems.length)
    throw new Error("Đơn hàng phải có ít nhất một sản phẩm.");
  const shipping = subtotal >= 500000 ? 0 : 30000;
  const totalAmount = subtotal + shipping;
  if (!Number.isSafeInteger(totalAmount))
    throw new Error("Tổng tiền đơn hàng vượt giới hạn hợp lệ.");

  const order = {
    id: makeId("ord"),
    userId: String(userId),
    customerName,
    phone,
    address,
    items: orderItems.map(({ product, productId, quantity }) => ({
      productId,
      name: product.name,
      price: product.price,
      quantity,
    })),
    subtotal,
    shipping,
    totalAmount,
    status: 0,
    createdAt: new Date().toLocaleString("vi-VN"),
  };
  const stockChanges = orderItems.map(({ product, productId, quantity }) => ({
    productId,
    originalStock: product.stockQuantity,
    nextStock: product.stockQuantity - quantity,
  }));

  return withStockRollback(stockChanges, async () => {
    const response = await api.post("/orders", order);
    return response.data;
  });
};

export const cancelOrderApi = async (orderId, requesterId) => {
  const [requester, order] = await Promise.all([
    fetchUserById(requesterId),
    fetchOrderById(orderId),
  ]);
  if (!requester || requester.status !== "ACTIVE" || !order) {
    throw new Error("Không tìm thấy đơn hàng.");
  }

  const isAdmin = requester.role === "ADMIN";
  if (!isAdmin && String(order.userId) !== String(requester.id)) {
    throw new Error("Không tìm thấy đơn hàng.");
  }
  const allowedStatuses = isAdmin ? [0, 1] : [0];
  if (!allowedStatuses.includes(order.status)) {
    throw new Error("Đơn hàng không ở trạng thái có thể huỷ.");
  }

  const quantities = new Map();
  for (const item of order.items) {
    const productId = String(item.productId);
    quantities.set(
      productId,
      (quantities.get(productId) || 0) + Number(item.quantity),
    );
  }
  const stockChanges = await Promise.all(
    [...quantities.entries()].map(async ([productId, quantity]) => {
      const product = await fetchProductById(productId);
      if (!product)
        throw new Error(`Không thể hoàn kho cho sản phẩm ${productId}.`);
      return {
        productId,
        originalStock: product.stockQuantity,
        nextStock: product.stockQuantity + quantity,
      };
    }),
  );

  return withStockRollback(stockChanges, async () => {
    const response = await api.patch(
      `/orders/${encodeURIComponent(String(orderId))}`,
      { status: -1 },
    );
    return response.data;
  });
};

export const completeOrderApi = async (orderId, userId) => {
  const [user, order] = await Promise.all([
    fetchUserById(userId),
    fetchOrderById(orderId),
  ]);
  if (
    !user ||
    user.role !== "USER" ||
    String(order?.userId) !== String(user.id)
  ) {
    throw new Error("Không tìm thấy đơn hàng.");
  }
  if (order.status !== 3)
    throw new Error("Chỉ đơn đã giao hàng mới có thể hoàn thành.");

  const response = await api.patch(
    `/orders/${encodeURIComponent(String(orderId))}`,
    { status: 4 },
  );
  return response.data;
};

export const advanceOrderStatusApi = async (orderId, adminId, status) => {
  const [admin, order] = await Promise.all([
    fetchUserById(adminId),
    fetchOrderById(orderId),
  ]);
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") {
    throw new Error("Bạn không có quyền cập nhật đơn hàng.");
  }
  if (!order) throw new Error("Không tìm thấy đơn hàng.");
  if (status !== order.status + 1 || order.status < 0 || order.status >= 3) {
    throw new Error("Trạng thái đơn hàng chỉ được chuyển tiếp từng bước.");
  }

  const response = await api.patch(
    `/orders/${encodeURIComponent(String(orderId))}`,
    { status },
  );
  return response.data;
};
