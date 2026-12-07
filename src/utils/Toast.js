import { toast } from "react-toastify";

// Default global configuration options
const defaultOptions = {
  position: "bottom-right",
  autoClose: 3000,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  progress: undefined,
  theme: "colored", // "light", "dark", or "colored"
};

export const toastUtil = {
  success: (message, options = {}) => {
    toast.success(message, { ...defaultOptions, ...options });
  },

  error: (message, options = {}) => {
    toast.error(message, { ...defaultOptions, ...options });
  },

  info: (message, options = {}) => {
    toast.info(message, { ...defaultOptions, ...options });
  },

  warn: (message, options = {}) => {
    toast.warn(message, { ...defaultOptions, ...options });
  },

  // Useful for async operations (loading -> success/error)
  promise: (asyncFunction, { loading, success, error }, options = {}) => {
    return toast.promise(
      asyncFunction,
      { loading, success, error },
      { ...defaultOptions, ...options },
    );
  },
};
