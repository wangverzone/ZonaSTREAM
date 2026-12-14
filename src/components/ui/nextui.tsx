import React, { forwardRef, useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import ChevronLeft from '@/src/assets/icons/ChevronLeftIcon';
import ChevronRight from '@/src/assets/icons/ChevronRightIcon';
import ChevronDown from '@/src/assets/icons/ChevronDownIcon';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type NextUIColor = 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
export type NextUIVariant = 'solid' | 'bordered' | 'light' | 'flat' | 'faded' | 'shadow' | 'ghost';
export type NextUISize = 'sm' | 'md' | 'lg';
export type NextUIRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';

const radiusMap: Record<NextUIRadius, string> = {
  none: 'rounded-none',
  sm: 'rounded-small',
  md: 'rounded-medium',
  lg: 'rounded-large',
  full: 'rounded-full',
};

const buttonVariantColorMap: Record<NextUIVariant, Record<NextUIColor, string>> = {
  solid: {
    default: 'bg-default text-default-foreground hover:opacity-90',
    primary: 'bg-primary text-primary-foreground hover:opacity-90',
    secondary: 'bg-secondary text-secondary-foreground hover:opacity-90',
    success: 'bg-success text-success-foreground hover:opacity-90',
    warning: 'bg-warning text-warning-foreground hover:opacity-90',
    danger: 'bg-danger text-danger-foreground hover:opacity-90',
  },
  bordered: {
    default: 'border-2 border-default bg-transparent text-foreground hover:bg-default/20',
    primary: 'border-2 border-primary bg-transparent text-primary hover:bg-primary/15',
    secondary: 'border-2 border-secondary bg-transparent text-secondary hover:bg-secondary/15',
    success: 'border-2 border-success bg-transparent text-success hover:bg-success/15',
    warning: 'border-2 border-warning bg-transparent text-warning hover:bg-warning/15',
    danger: 'border-2 border-danger bg-transparent text-danger hover:bg-danger/15',
  },
  light: {
    default: 'bg-transparent text-foreground hover:bg-default/40',
    primary: 'bg-transparent text-primary hover:bg-primary/20',
    secondary: 'bg-transparent text-secondary hover:bg-secondary/20',
    success: 'bg-transparent text-success hover:bg-success/20',
    warning: 'bg-transparent text-warning hover:bg-warning/20',
    danger: 'bg-transparent text-danger hover:bg-danger/20',
  },
  flat: {
    default: 'bg-default/40 text-default-foreground hover:bg-default/60',
    primary: 'bg-primary/20 text-primary hover:bg-primary/30',
    secondary: 'bg-secondary/20 text-secondary hover:bg-secondary/30',
    success: 'bg-success/20 text-success hover:bg-success/30',
    warning: 'bg-warning/20 text-warning hover:bg-warning/30',
    danger: 'bg-danger/20 text-danger hover:bg-danger/30',
  },
  faded: {
    default: 'border border-default bg-default-100 text-foreground hover:bg-default-200',
    primary: 'border border-default bg-default-100 text-primary hover:bg-default-200',
    secondary: 'border border-default bg-default-100 text-secondary hover:bg-default-200',
    success: 'border border-default bg-default-100 text-success hover:bg-default-200',
    warning: 'border border-default bg-default-100 text-warning hover:bg-default-200',
    danger: 'border border-default bg-default-100 text-danger hover:bg-default-200',
  },
  shadow: {
    default: 'bg-default text-default-foreground shadow-lg shadow-default/40 hover:opacity-90',
    primary: 'bg-primary text-primary-foreground shadow-lg shadow-primary/40 hover:opacity-90',
    secondary: 'bg-secondary text-secondary-foreground shadow-lg shadow-secondary/40 hover:opacity-90',
    success: 'bg-success text-success-foreground shadow-lg shadow-success/40 hover:opacity-90',
    warning: 'bg-warning text-warning-foreground shadow-lg shadow-warning/40 hover:opacity-90',
    danger: 'bg-danger text-danger-foreground shadow-lg shadow-danger/40 hover:opacity-90',
  },
  ghost: {
    default: 'border-2 border-default bg-transparent text-foreground hover:bg-default hover:text-default-foreground',
    primary: 'border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-foreground',
    secondary: 'border-2 border-secondary bg-transparent text-secondary hover:bg-secondary hover:text-secondary-foreground',
    success: 'border-2 border-success bg-transparent text-success hover:bg-success hover:text-success-foreground',
    warning: 'border-2 border-warning bg-transparent text-warning hover:bg-warning hover:text-warning-foreground',
    danger: 'border-2 border-danger bg-transparent text-danger hover:bg-danger hover:text-danger-foreground',
  },
};

export interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  color?: NextUIColor;
  variant?: NextUIVariant;
  size?: NextUISize;
  radius?: NextUIRadius;
  isIconOnly?: boolean;
  isDisabled?: boolean;
  isLoading?: boolean;
  fullWidth?: boolean;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
  onPress?: () => void;
  as?: React.ElementType;
  to?: string;
  href?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className,
      color = 'default',
      variant = 'solid',
      size = 'md',
      radius = 'md',
      isIconOnly = false,
      isDisabled = false,
      isLoading = false,
      fullWidth = false,
      startContent,
      endContent,
      onPress,
      onClick,
      type = 'button',
      as: Component,
      ...rest
    },
    ref,
  ) => {
    const sizeClasses = isIconOnly
      ? size === 'sm'
        ? 'h-8 w-8 min-w-8 p-0 text-xs'
        : size === 'lg'
          ? 'h-12 w-12 min-w-12 p-0 text-base'
          : 'h-10 w-10 min-w-10 p-0 text-sm'
      : size === 'sm'
        ? 'h-8 px-3 text-xs gap-1.5'
        : size === 'lg'
          ? 'h-12 px-6 text-base gap-2.5'
          : 'h-10 px-4 text-sm gap-2';

    const classes = cn(
      'relative inline-flex items-center justify-center whitespace-nowrap font-medium select-none cursor-pointer transition-all duration-150 active:scale-[0.97] outline-none focus-visible:ring-2 focus-visible:ring-focus',
      radiusMap[radius],
      sizeClasses,
      buttonVariantColorMap[variant][color],
      fullWidth && 'w-full',
      (isDisabled || isLoading) && 'opacity-50 pointer-events-none',
      className,
    );

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isDisabled || isLoading) return;
      onPress?.();
      onClick?.(e);
    };

    if (Component) {
      return (
        <Component ref={ref} className={classes} onClick={handleClick} {...rest}>
          {startContent}
          {children}
          {endContent}
        </Component>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled || isLoading}
        className={classes}
        onClick={handleClick}
        {...rest}
      >
        {isLoading ? <Spinner size="sm" /> : startContent}
        {children}
        {endContent}
      </button>
    );
  },
);
Button.displayName = 'Button';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  isPressable?: boolean;
  isHoverable?: boolean;
  isFooterBlurred?: boolean;
  shadow?: 'none' | 'sm' | 'md' | 'lg';
  radius?: NextUIRadius;
  onPress?: () => void;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      className,
      isPressable,
      isHoverable,
      shadow = 'md',
      radius = 'lg',
      onPress,
      onClick,
      ...rest
    },
    ref,
  ) => {
    const shadowClass =
      shadow === 'none'
        ? 'shadow-none'
        : shadow === 'sm'
          ? 'shadow-small'
          : shadow === 'lg'
            ? 'shadow-large'
            : 'shadow-medium';
    return (
      <div
        ref={ref}
        className={cn(
          'relative flex flex-col overflow-hidden bg-content1 text-foreground transition-transform duration-200',
          radiusMap[radius],
          shadowClass,
          isHoverable && 'hover:bg-content2',
          isPressable && 'cursor-pointer active:scale-[0.98]',
          className,
        )}
        onClick={(e) => {
          onPress?.();
          onClick?.(e);
        }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
Card.displayName = 'Card';

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-3 z-10', className)} {...props} />
  ),
);
CardHeader.displayName = 'CardHeader';

export const CardBody = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('relative flex flex-1 flex-col p-3', className)} {...props} />
  ),
);
CardBody.displayName = 'CardBody';

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-3 z-10', className)} {...props} />
  ),
);
CardFooter.displayName = 'CardFooter';

export interface ChipProps extends React.HTMLAttributes<HTMLDivElement> {
  color?: NextUIColor;
  variant?: 'solid' | 'bordered' | 'light' | 'flat' | 'faded' | 'shadow' | 'dot';
  size?: NextUISize;
  radius?: NextUIRadius;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
}

export const Chip = forwardRef<HTMLDivElement, ChipProps>(
  (
    {
      children,
      className,
      color = 'default',
      variant = 'solid',
      size = 'md',
      radius = 'full',
      startContent,
      endContent,
      ...rest
    },
    ref,
  ) => {
    const mappedVariant: NextUIVariant = variant === 'dot' ? 'bordered' : variant;
    const sizeCls =
      size === 'sm' ? 'h-6 px-2 text-xs' : size === 'lg' ? 'h-8 px-3 text-sm' : 'h-7 px-2.5 text-xs';
    return (
      <div
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-1 whitespace-nowrap font-medium',
          radiusMap[radius],
          sizeCls,
          buttonVariantColorMap[mappedVariant][color],
          'hover:opacity-100',
          className,
        )}
        {...rest}
      >
        {startContent}
        <span>{children}</span>
        {endContent}
      </div>
    );
  },
);
Chip.displayName = 'Chip';

export const Divider = ({
  className,
  orientation = 'horizontal',
}: {
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}) => (
  <div
    role="separator"
    className={cn(
      'shrink-0 bg-divider',
      orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
      className,
    )}
  />
);

export const Spacer = ({ x = 0, y = 0 }: { x?: number; y?: number }) => (
  <span
    aria-hidden="true"
    className="inline-block shrink-0"
    style={{ width: `${x * 4}px`, height: `${y * 4}px` }}
  />
);

export const Spinner = ({
  size = 'md',
  color = 'primary',
  className,
}: {
  size?: NextUISize;
  color?: NextUIColor;
  className?: string;
}) => {
  const s = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const c =
    color === 'primary'
      ? 'border-primary'
      : color === 'secondary'
        ? 'border-secondary'
        : color === 'danger'
          ? 'border-danger'
          : 'border-foreground';
  return (
    <span
      className={cn(
        'inline-block animate-spin rounded-full border-2 border-solid border-t-transparent',
        s,
        c,
        className,
      )}
    />
  );
};

export const Skeleton = ({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) => (
  <div className={cn('animate-pulse rounded-medium bg-default-200/70', className)}>{children}</div>
);

export const Kbd = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <kbd
    className={cn(
      'inline-flex items-center justify-center rounded-small bg-default-100 px-2 py-0.5 font-sans text-xs font-medium text-foreground shadow-small border border-divider',
      className,
    )}
  >
    {children}
  </kbd>
);

export const Switch = ({
  isSelected,
  onValueChange,
  isDisabled,
  size = 'md',
  color = 'primary',
  children,
  className,
}: {
  isSelected?: boolean;
  onValueChange?: (val: boolean) => void;
  isDisabled?: boolean;
  size?: NextUISize;
  color?: NextUIColor;
  children?: React.ReactNode;
  className?: string;
}) => {
  const bg =
    color === 'secondary'
      ? 'bg-secondary'
      : color === 'success'
        ? 'bg-success'
        : color === 'warning'
          ? 'bg-warning'
          : color === 'danger'
            ? 'bg-danger'
            : 'bg-primary';
  const trackSize = size === 'sm' ? 'h-5 w-9' : size === 'lg' ? 'h-7 w-13' : 'h-6 w-11';
  const thumbSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const translate =
    size === 'sm'
      ? isSelected
        ? 'translate-x-4'
        : 'translate-x-0.5'
      : size === 'lg'
        ? isSelected
          ? 'translate-x-6'
          : 'translate-x-0.5'
        : isSelected
          ? 'translate-x-5'
          : 'translate-x-0.5';

  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 select-none',
        isDisabled && 'opacity-50 pointer-events-none',
        className,
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(isSelected)}
        disabled={isDisabled}
        onClick={() => onValueChange?.(!isSelected)}
        className={cn(
          'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200',
          trackSize,
          isSelected ? bg : 'bg-default-200',
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block rounded-full bg-white shadow-sm transition-transform duration-200',
            thumbSize,
            translate,
          )}
        />
      </button>
      {children ? <span className="text-sm text-foreground">{children}</span> : null}
    </label>
  );
};

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  description?: string;
  errorMessage?: string;
  isInvalid?: boolean;
  isClearable?: boolean;
  onClear?: () => void;
  onValueChange?: (value: string) => void;
  variant?: 'flat' | 'bordered' | 'faded' | 'underlined';
  size?: NextUISize;
  radius?: NextUIRadius;
  startContent?: React.ReactNode;
  endContent?: React.ReactNode;
  classNames?: {
    base?: string;
    inputWrapper?: string;
    input?: string;
  };
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      description,
      errorMessage,
      isInvalid,
      isClearable,
      onClear,
      onValueChange,
      onChange,
      variant = 'flat',
      size = 'md',
      radius = 'md',
      startContent,
      endContent,
      className,
      classNames,
      value,
      ...rest
    },
    ref,
  ) => {
    const wrapperVariant =
      variant === 'bordered'
        ? 'border-2 border-default-200 bg-transparent focus-within:border-primary'
        : variant === 'faded'
          ? 'border-2 border-default-200 bg-default-100 focus-within:border-primary'
          : variant === 'underlined'
            ? 'border-b-2 border-default-200 rounded-none bg-transparent focus-within:border-primary'
            : 'bg-default-100 hover:bg-default-200/70 focus-within:bg-default-100';

    const heightCls = size === 'sm' ? 'h-9' : size === 'lg' ? 'h-12' : 'h-10';

    return (
      <div className={cn('flex flex-col gap-1.5 w-full', classNames?.base, className)}>
        {label ? <label className="text-xs font-medium text-foreground/80">{label}</label> : null}
        <div
          className={cn(
            'relative flex items-center gap-2 px-3 transition-colors',
            radiusMap[radius],
            heightCls,
            wrapperVariant,
            isInvalid && 'border-danger',
            classNames?.inputWrapper,
          )}
        >
          {startContent}
          <input
            ref={ref}
            value={value}
            onChange={(e) => {
              onChange?.(e);
              onValueChange?.(e.target.value);
            }}
            className={cn(
              'w-full bg-transparent text-sm text-foreground placeholder:text-default-500 outline-none',
              classNames?.input,
            )}
            {...rest}
          />
          {isClearable && value ? (
            <button
              type="button"
              onClick={() => {
                onClear?.();
                onValueChange?.('');
              }}
              className="text-default-400 hover:text-foreground text-xs px-1"
            >
              ✕
            </button>
          ) : null}
          {endContent}
        </div>
        {errorMessage && isInvalid ? (
          <span className="text-xs text-danger">{errorMessage}</span>
        ) : description ? (
          <span className="text-xs text-default-500">{description}</span>
        ) : null}
      </div>
    );
  },
);
Input.displayName = 'Input';

export const Avatar = ({
  src,
  name,
  size = 'md',
  color = 'default',
  isBordered,
  className,
}: {
  src?: string;
  name?: string;
  size?: NextUISize;
  color?: NextUIColor;
  isBordered?: boolean;
  className?: string;
}) => {
  const [imgErr, setImgErr] = React.useState(false);

  React.useEffect(() => {
    setImgErr(false);
  }, [src]);

  const s = size === 'sm' ? 'h-8 w-8 text-xs' : size === 'lg' ? 'h-14 w-14 text-base' : 'h-10 w-10 text-sm';
  const ring =
    color === 'primary'
      ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
      : 'ring-2 ring-default ring-offset-2 ring-offset-background';
  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-default-200 font-semibold text-foreground',
        s,
        isBordered && ring,
        className,
      )}
    >
      {src && !imgErr ? (
        <img
          src={src}
          alt={name || 'avatar'}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{(name || 'S').slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
};

export const Progress = ({
  value = 0,
  maxValue = 100,
  color = 'primary',
  size = 'sm',
  className,
  label,
}: {
  value?: number;
  maxValue?: number;
  color?: NextUIColor;
  size?: NextUISize;
  className?: string;
  label?: string;
}) => {
  const pct = Math.max(0, Math.min(100, (value / maxValue) * 100));
  const h = size === 'sm' ? 'h-1.5' : size === 'lg' ? 'h-3' : 'h-2';
  const c =
    color === 'secondary'
      ? 'bg-secondary'
      : color === 'success'
        ? 'bg-success'
        : color === 'warning'
          ? 'bg-warning'
          : color === 'danger'
            ? 'bg-danger'
            : 'bg-primary';
  return (
    <div className={cn('flex flex-col gap-1 w-full', className)}>
      {label ? <span className="text-xs text-foreground/80">{label}</span> : null}
      <div className={cn('w-full overflow-hidden rounded-full bg-default-200/60', h)}>
        <div
          className={cn('h-full rounded-full transition-all duration-300', c)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const Pagination = ({
  total,
  page = 1,
  onChange,
  showControls = true,
  className,
}: {
  total: number;
  page?: number;
  onChange?: (page: number) => void;
  showControls?: boolean;
  className?: string;
}) => {
  if (total <= 1) return null;

  const pages: (number | 'dots')[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('dots');
    for (let i = Math.max(2, page - 1); i <= Math.min(total - 1, page + 1); i++) {
      pages.push(i);
    }
    if (page < total - 2) pages.push('dots');
    pages.push(total);
  }

  return (
    <nav className={cn('flex items-center justify-center gap-1.5', className)} aria-label="pagination">
      {showControls ? (
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange?.(Math.max(1, page - 1))}
          className="flex h-9 w-9 items-center justify-center rounded-medium bg-default-100 text-foreground hover:bg-default-200 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft width={18} height={18} />
        </button>
      ) : null}
      {pages.map((p, idx) =>
        p === 'dots' ? (
          <span key={`dots-${idx}`} className="px-2 text-default-500">
            ...
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange?.(p)}
            className={cn(
              'flex h-9 min-w-9 items-center justify-center rounded-medium px-2 text-sm font-medium transition-colors cursor-pointer',
              p === page
                ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30'
                : 'bg-default-100 text-foreground hover:bg-default-200',
            )}
          >
            {p}
          </button>
        ),
      )}
      {showControls ? (
        <button
          type="button"
          disabled={page >= total}
          onClick={() => onChange?.(Math.min(total, page + 1))}
          className="flex h-9 w-9 items-center justify-center rounded-medium bg-default-100 text-foreground hover:bg-default-200 disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight width={18} height={18} />
        </button>
      ) : null}
    </nav>
  );
};

export const Tooltip = ({
  content,
  children,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: string;
}) => {
  const [show, setShow] = useState(false);
  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && content ? (
        <div className="pointer-events-none absolute -top-9 left-1/2 z-[5000] -translate-x-1/2 whitespace-nowrap rounded-small border border-divider bg-content1 px-2.5 py-1 text-xs font-medium text-foreground shadow-medium">
          {content}
        </div>
      ) : null}
    </div>
  );
};

export const Accordion = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: string;
}) => <div className={cn('flex flex-col gap-2 w-full', className)}>{children}</div>;

export const AccordionItem = ({
  title,
  subtitle,
  children,
  defaultOpen = false,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-medium border border-divider bg-content1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-content2/60 transition-colors cursor-pointer"
      >
        <div className="flex flex-col">
          <span className="text-base font-medium text-foreground">{title}</span>
          {subtitle ? <span className="text-xs text-foreground/60">{subtitle}</span> : null}
        </div>
        <span className={cn('transition-transform duration-200', open && 'rotate-180')}>
          <ChevronDown width={18} height={18} />
        </span>
      </button>
      {open ? <div className="border-t border-divider px-4 py-3">{children}</div> : null}
    </div>
  );
};
