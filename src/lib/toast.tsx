
import { toast } from 'react-toastify';

import CustomToast, {
  type ToastType,
  type ToastAction,
} from '@/components/ui/CustomToast';

interface ToastOptions {
  description?: string;
  actions?: ToastAction[];
  duration?: number;
}

export function showToast(
  type: ToastType,
  title: string,
  options: ToastOptions = {}
) {
  const duration = options.duration ?? 3000;

  toast(({ closeToast, isPaused }) => (
    <CustomToast
      type={type}
      title={title}
      description={options.description}
      actions={options.actions}
      closeToast={closeToast}
      isPaused={isPaused}
      duration={duration}
    />
  ), {
    autoClose: duration,
    closeButton: false,
    hideProgressBar: true,
    closeOnClick: false,
    pauseOnHover: true,
    draggable: false,
    className: '!bg-transparent !shadow-none !p-0 !min-h-0 !border-0',
  });
}
