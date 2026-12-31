import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X, Maximize2, Minimize2 } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';
import { isTopOverlay, popOverlay, pushOverlay } from '../../../lib/utils/overlayStack';

export interface DrawerProps {
  isOpen: boolean;
  /** Return false when a parent needs to keep the drawer open, for example to confirm a dirty form. */
  onClose: () => void | boolean;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | 'full';
  allowFullScreen?: boolean;
  defaultFullScreen?: boolean;
  isFullScreen?: boolean;
  onToggleFullScreen?: (fullScreen: boolean) => void;
  headerActions?: React.ReactNode;
  toolbar?: React.ReactNode;
  preserveAppHeader?: boolean;
  /** Di layar lg ke atas, biarkan Sidebar aplikasi (240px) terlihat; klik di atasnya meminta tutup. */
  preserveAppSidebar?: boolean;
  closeOnEscape?: boolean;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'md',
  allowFullScreen = true,
  defaultFullScreen = false,
  isFullScreen: controlledFullScreen,
  onToggleFullScreen,
  headerActions,
  toolbar,
  preserveAppHeader = false,
  preserveAppSidebar = false,
  closeOnEscape = true,
}) => {
  const titleId = useId();
  const overlayId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const [internalFullScreen, setInternalFullScreen] = useState(defaultFullScreen);
  const isFullScreen =
    controlledFullScreen !== undefined ? controlledFullScreen : internalFullScreen;

  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  // Sync / Reset full page state and handle animated mount/unmount
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      setInternalFullScreen(defaultFullScreen);
    } else if (shouldRender) {
      setIsClosing(true);
      timer = setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 250);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isOpen, defaultFullScreen, shouldRender]);

  const handleInitiateClose = useCallback(() => {
    if (isClosing) return;
    if (onClose() === false) return;
    setIsClosing(true);
  }, [isClosing, onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!closeOnEscape) return;
        if (!isTopOverlay(overlayId)) return;
        e.stopPropagation?.();
        e.stopImmediatePropagation?.();
        if (isFullScreen) {
          setInternalFullScreen(false);
          onToggleFullScreen?.(false);
        } else {
          handleInitiateClose();
        }
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusable = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) {
          e.preventDefault();
          drawerRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    if (shouldRender) {
      pushOverlay(overlayId);
      previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      if (shouldRender) {
        popOverlay(overlayId);
      }
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
      if (shouldRender) previouslyFocusedRef.current?.focus();
    };
  }, [
    shouldRender,
    overlayId,
    isFullScreen,
    onToggleFullScreen,
    handleInitiateClose,
    closeOnEscape,
  ]);

  if (!shouldRender) return null;

  const handleToggleFullScreen = () => {
    const nextState = !isFullScreen;
    setInternalFullScreen(nextState);
    onToggleFullScreen?.(nextState);
  };

  const widthStyles = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-xl',
    xl: 'max-w-2xl',
    '2xl': 'max-w-3xl',
    '3xl': 'max-w-4xl',
    '4xl': 'max-w-5xl',
    full: 'max-w-6xl',
  };

  const isBackdropVisible = isOpen && !isClosing && !isFullScreen;

  return (
    <div className={`fixed inset-0 overflow-hidden ${preserveAppHeader ? 'z-20' : 'z-50'}`}>
      {/* Backdrop */}
      <div
        className={`fixed ${preserveAppHeader ? 'top-20' : 'top-0'} inset-x-0 bottom-0 ${
          preserveAppSidebar ? 'lg:left-[var(--app-sidebar-width)]' : ''
        } bg-[#22201F]/40 backdrop-blur-xs transition-opacity duration-300 ease-in-out dark:bg-black/70 ${
          isBackdropVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={handleInitiateClose}
        aria-hidden="true"
      />

      {/* Area Sidebar tetap bagian dari overlay modal: klik di sana sama dengan klik backdrop. */}
      {preserveAppSidebar && (
        <div
          data-testid="drawer-sidebar-cover"
          className="fixed inset-y-0 left-0 hidden w-[var(--app-sidebar-width)] lg:block"
          onClick={handleInitiateClose}
          aria-hidden="true"
        />
      )}

      {/* Container anchored to the right edge with justify-end so it extends strictly from right to left */}
      <div
        className={`fixed ${preserveAppHeader ? 'top-20' : 'inset-y-0'} bottom-0 right-0 ${
          preserveAppSidebar ? 'lg:left-[var(--app-sidebar-width)]' : ''
        } flex justify-end max-w-full pointer-events-none transition-[padding] duration-300 ease-in-out ${
          isFullScreen ? 'pl-0' : 'sm:pl-10 pl-0'
        }`}
      >
        <div
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`pointer-events-auto origin-right w-screen ${
            isFullScreen ? 'max-w-full' : widthStyles[width]
          } bg-white shadow-2xl flex flex-col justify-between z-10 ${
            isClosing ? 'animate-slideOutRight' : 'animate-slideInRight'
          } transition-[max-width] duration-300 ease-in-out dark:bg-[#1C1A19] dark:border-l dark:border-stone-800 dark:text-stone-100`}
        >
          {/* Drawer Header */}
          <div
            className={`flex items-center justify-between border-b border-stone-200/80 py-4 dark:border-stone-800 shrink-0 ${
              isFullScreen ? 'px-4 sm:px-8' : 'px-6'
            }`}
          >
            <div className="min-w-0 pr-4">
              <h3
                id={titleId}
                className="text-base font-bold text-stone-900 dark:text-stone-100 break-words"
              >
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-stone-500 mt-0.5 dark:text-stone-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>

            {headerActions && (
              <div className="flex items-center gap-1.5 shrink-0">{headerActions}</div>
            )}
          </div>

          {/* Drawer Content */}
          <section
            aria-label={`${title} content`}
            className={`flex-1 overflow-y-auto text-sm text-stone-600 dark:text-stone-300 transition-all duration-300 ${
              isFullScreen ? 'w-full px-4 pb-6 sm:px-8' : 'px-4 sm:px-6 pb-6'
            }`}
          >
            <div
              role="toolbar"
              aria-label={`${title} navigation and controls`}
              className={`sticky top-0 z-20 ${
                isFullScreen ? '-mx-4 sm:-mx-8 px-4 sm:px-8' : '-mx-4 sm:-mx-6 px-4 sm:px-6'
              } mb-4 flex min-w-0 items-center gap-1.5 border-b border-stone-200/80 bg-white/95 py-2.5 shadow-2xs backdrop-blur-md dark:border-stone-800 dark:bg-[#1C1A19]/95`}
            >
              {toolbar && (
                <div className="min-w-0 flex-1 overflow-x-auto scrollbar-none">{toolbar}</div>
              )}

              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {/* Fullscreen Expand / Restore Toggle Button */}
                {allowFullScreen && (
                  <IconButton
                    onClick={handleToggleFullScreen}
                    label={isFullScreen ? 'Kembali ke tampilan normal' : 'Perluas ke halaman penuh'}
                    size="md"
                    variant="ghost"
                    className="hidden text-stone-500 hover:text-[#22201F] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-[#B1E743] sm:inline-flex"
                  >
                    {isFullScreen ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </IconButton>
                )}

                <IconButton
                  onClick={handleInitiateClose}
                  label="Tutup panel"
                  size="md"
                  variant="ghost"
                  className="text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                >
                  <X className="h-5 w-5" />
                </IconButton>
              </div>
            </div>

            {children}
          </section>

          {/* Drawer Footer */}
          {footer && (
            <div
              className={`border-t border-stone-200/80 py-4 bg-stone-50 dark:border-stone-800 dark:bg-[#141413]/60 shrink-0 transition-all duration-300 ${
                isFullScreen ? 'px-4 sm:px-8' : 'px-4'
              }`}
            >
              <div className={isFullScreen ? 'w-full' : ''}>{footer}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
