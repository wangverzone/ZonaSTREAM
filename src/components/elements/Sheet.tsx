import * as React from 'react';
import * as SheetPrimitive from '@radix-ui/react-dialog';
import { motion, type PanInfo } from 'framer-motion';
import { tv, type VariantProps } from 'tailwind-variants';
import { cn } from '@/src/components/ui/nextui';
import Close from '@/src/assets/icons/CloseIcon';

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetPortal = ({ ...props }: SheetPrimitive.DialogPortalProps) => (
  <SheetPrimitive.Portal {...props} />
);

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-[9998] cursor-pointer bg-background/[0.6] backdrop-blur-2xl',
      className,
    )}
    {...props}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const sheetContentStyles = tv({
  base: 'fixed inset-y-0 z-[9999] w-[250px] bg-content1 p-4 shadow-large transition ease-in-out will-change-transform focus:outline-none sm:p-6 overflow-y-auto',
  variants: {
    side: {
      top: 'inset-x-0 top-0 bottom-auto w-full rounded-b-large',
      right: 'right-0 h-full rounded-l-large',
      bottom: 'inset-x-0 bottom-0 top-auto w-full rounded-t-large',
      left: 'left-0 h-full rounded-r-large',
    },
    size: {
      content: '',
      default: '',
      sm: '',
      lg: '',
      xl: '',
      full: '',
    },
  },
  compoundVariants: [
    { side: ['top', 'bottom'], size: 'content', class: 'max-h-[85vh] min-h-[150px]' },
    { side: ['top', 'bottom'], size: 'default', class: 'h-1/3 min-h-[150px]' },
    { side: ['top', 'bottom'], size: 'lg', class: 'h-1/2 min-h-[150px]' },
    { side: ['top', 'bottom'], size: 'xl', class: 'h-5/6 min-h-[150px]' },
    { side: ['right', 'left'], size: 'content', class: 'max-w-[90vw] min-w-[280px] sm:w-[360px]' },
    { side: ['right', 'left'], size: 'default', class: 'w-[85vw] sm:w-[380px] min-w-[260px]' },
    { side: ['right', 'left'], size: 'sm', class: 'w-[280px]' },
    { side: ['right', 'left'], size: 'lg', class: 'w-[90vw] sm:w-[520px]' },
  ],
  defaultVariants: {
    side: 'right',
    size: 'default',
  },
});

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
    VariantProps<typeof sheetContentStyles> {
  hideCloseButton?: boolean;
  swipeDownToClose?: boolean;
  open?: boolean;
  onOpenChange?: () => void;
  container?: HTMLElement;
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(
  (
    {
      children,
      hideCloseButton,
      swipeDownToClose,
      open,
      onOpenChange,
      container,
      className,
      side,
      size,
      ...props
    },
    forwardedRef,
  ) => {
    const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (info.offset.y > 100 && open && onOpenChange && swipeDownToClose && side === 'bottom') {
        onOpenChange();
      }
    };
    return (
      <SheetPortal container={container}>
        <SheetOverlay />
        <SheetPrimitive.Content
          className={cn(sheetContentStyles({ side, size }), className)}
          {...props}
          ref={forwardedRef}
          asChild
        >
          <motion.div
            drag={swipeDownToClose && side === 'bottom' ? 'y' : false}
            dragDirectionLock
            dragConstraints={{ top: 0, bottom: 300 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            dragMomentum={false}
            onDragEnd={handleDragEnd}
          >
            {swipeDownToClose && side === 'bottom' ? (
              <div className="mx-auto mt-1 mb-3 h-1 w-[75px] rounded-small bg-default-foreground/60" />
            ) : null}
            {!hideCloseButton ? (
              <SheetPrimitive.Close className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-small opacity-70 transition-opacity hover:opacity-100 cursor-pointer">
                <Close className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </SheetPrimitive.Close>
            ) : null}
            {children}
          </motion.div>
        </SheetPrimitive.Content>
      </SheetPortal>
    );
  },
);
SheetContent.displayName = 'SheetContent';

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-y-2 text-center sm:text-left', className)} {...props} />
);
const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('flex flex-col-reverse gap-y-2 sm:flex-row sm:justify-end sm:gap-x-2', className)}
    {...props}
  />
);
const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title
    ref={ref}
    className={cn('font-semibold text-default-foreground', className)}
    {...props}
  />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description
    ref={ref}
    className={cn('text-sm text-foreground/60', className)}
    {...props}
  />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription };
