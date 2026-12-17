'use client';
import {
    XCircle,
    Info,
    AlertTriangle,
    X,
} from 'lucide-react';

import type { ToastContentProps } from 'react-toastify';
import Button from './Button/Button';
import MaskIcon from './MaskIcon';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastAction {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary';
}

interface CustomToastProps {
    type: ToastType;
    title: string;
    description?: string;
    actions?: ToastAction[];
    closeToast: ToastContentProps['closeToast'];
    isPaused: boolean;
    duration?: number;
}

const toastConfig = {
    success: {
        // icon: 'check-circle-stroke-16.svg',
        iconColor: 'text-(--success-normal)',
        iconBg: 'bg-(--success-light)',
        progress: 'bg-(--success-normal)',
    },
    error: {
        icon: XCircle,
        iconColor: 'text-red-600',
        iconBg: 'bg-red-50',
        progress: 'bg-red-600',
    },
    info: {
        icon: Info,
        iconColor: 'text-blue-600',
        iconBg: 'bg-blue-50',
        progress: 'bg-blue-600',
    },
    warning: {
        icon: AlertTriangle,
        iconColor: 'text-amber-600',
        iconBg: 'bg-amber-50',
        progress: 'bg-amber-500',
    },
};

export default function CustomToast({
    type,
    title,
    description,
    actions,
    closeToast,
    isPaused,
    duration = 3000,
}: CustomToastProps) {
    const config = toastConfig[type];
    // const Icon = config.icon;

    return (
        <div className="relative w-[440px] overflow-hidden rounded-sm bg-(--soft-white-light) pt-4 space-y-4 shadow-sm">

            {/* Toast content */}
            <div className="flex items-start gap-3 px-4">

                {/* Icon */}
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${config.iconBg}`}>
                    {type === 'success' ? (
                        <MaskIcon
                            src="/icons/check-circle-stroke-16.svg"
                            color='var(--success-normal)' width={20}
                            height={20}
                        />
                    ) : type === 'error' ? (
                        <XCircle className={`h-5 w-5 ${config.iconColor}`} />
                    ) : type === 'info' ? (
                        <Info className={`h-5 w-5 ${config.iconColor}`} />
                    ) : (
                        <AlertTriangle className={`h-5 w-5 ${config.iconColor}`} />
                    )}
                </div>

                {/* Message */}
                <div className="min-w-0 flex-1">
                    <h4 className="text-[16px] font-semibold leading-6 text-(--gray-dark-active)">
                        {title}
                    </h4>

                    {description && (
                        <p className="text-[14px] leading-5 text-(--gray-dark)">
                            {description}
                        </p>
                    )}

                    {/* Action buttons */}
                    {actions && actions.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            {actions.map((action, index) => (
                                <Button
                                    key={`${action.label}-${index}`}
                                    type="button"
                                    variant={
                                        action.variant === 'secondary'
                                            ? 'text'
                                            : 'primary'
                                    }
                                    size='xs'
                                    onClick={() => {
                                        action.onClick();
                                    }}
                                    className={
                                        action.variant === 'secondary'
                                            ? '!border !text-(--blue-dark-normal)'
                                            : ''
                                    }
                                >
                                    {action.label}
                                </Button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Close button */}
                <button
                    type="button"
                    onClick={closeToast}
                    aria-label="Close notification"
                    className="shrink-0 p-0.5 text-(--gray-dark)"
                >
                    <X size={20} />
                </button>
            </div>

            {/* Bottom progress line */}
            <div className="h-[4px] w-full">
                <div
                    className={`h-full ${config.progress}`}
                    style={{
                        animation: `toast-progress ${duration}ms linear forwards`,
                        animationPlayState: isPaused ? 'paused' : 'running',
                    }}
                />
            </div>
        </div>
    );
}
