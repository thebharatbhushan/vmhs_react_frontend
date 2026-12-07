import { useCallback } from "react";
import { toastUtil } from "../utils/Toast";

export const useToast = () => {
  const showSuccess = useCallback((message, options) => {
    toastUtil.success(message, options);
  }, []);

  const showError = useCallback((message, options) => {
    toastUtil.error(message, options);
  }, []);

  const showInfo = useCallback((message, options) => {
    toastUtil.info(message, options);
  }, []);

  const showWarn = useCallback((message, options) => {
    toastUtil.warn(message, options);
  }, []);

  const showPromise = useCallback((asyncFn, messages, options) => {
    return toastUtil.promise(asyncFn, messages, options);
  }, []);

  return {
    success: showSuccess,
    error: showError,
    info: showInfo,
    warn: showWarn,
    promise: showPromise,
  };
};
