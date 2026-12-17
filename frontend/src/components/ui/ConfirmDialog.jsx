import Modal from './Modal';
import Button from './Button';
import HoldToConfirmButton from './HoldToConfirmButton';

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  variant = 'danger',
  loading = false,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm text-[#64748B] dark:text-slate-300">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        {variant === 'danger' ? (
          <HoldToConfirmButton onConfirm={onConfirm} loading={loading}>
            Hold to {confirmText}
          </HoldToConfirmButton>
        ) : (
          <Button variant={variant} onClick={onConfirm} loading={loading}>
            {confirmText}
          </Button>
        )}
      </div>
    </Modal>
  );
}
