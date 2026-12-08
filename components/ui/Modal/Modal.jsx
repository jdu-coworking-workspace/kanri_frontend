import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
  className = "",
}) => {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizes = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    full: "max-w-[95vw] h-[95vh]",
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in"
      onClick={handleBackdropClick}
    >
      <div
        ref={modalRef}
        className={`bg-kanri-surface dark:bg-gray-900 w-full rounded-2xl shadow-xl flex flex-col max-h-[90vh] ${
          sizes[size] || sizes.md
        } ${className}`}
        style={{ animation: "fade-in 0.2s ease-out" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5 border-b border-kanri-border dark:border-gray-700">
          <h2 className="min-w-0 break-words text-lg sm:text-xl font-bold text-brand-primary dark:text-white">{title}</h2>
          <button
            onClick={onClose}
            className="shrink-0 p-2 text-brand-secondary dark:text-gray-400 hover:bg-kanri-bg dark:hover:bg-gray-800 hover:text-brand-primary dark:hover:text-white rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

// Modal Footer Component
const ModalFooter = ({ children, className = "" }) => {
  return (
    <div
      className={`flex items-center justify-end gap-3 pt-6 border-t border-kanri-border mt-auto ${className}`}
    >
      {children}
    </div>
  );
};

Modal.Footer = ModalFooter;

export default Modal;
