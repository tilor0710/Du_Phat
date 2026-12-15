import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const responseMessage = error.response?.data?.message
    let message = responseMessage || 'Đã xảy ra lỗi khi kết nối đến máy chủ.'

    if (error.code === 'ECONNABORTED') {
      message = 'Yêu cầu đã quá thời gian chờ. Vui lòng thử lại.'
    } else if (!error.response) {
      message = 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.'
    } else if (!responseMessage) {
      if (status === 400) message = 'Thông tin yêu cầu không hợp lệ.'
      else if (status === 404) message = 'Không tìm thấy dữ liệu yêu cầu.'
      else if (status === 409) message = 'Dữ liệu bị trùng hoặc xung đột.'
      else if (status >= 500) message = 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
    }

    const normalizedError = new Error(message)
    normalizedError.status = status
    normalizedError.code = error.code
    return Promise.reject(normalizedError)
  }
)

export default api
