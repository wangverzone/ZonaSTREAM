import * as React from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import * as SelectPrimitive from '@radix-ui/react-select';
import * as SliderPrimitive from '@radix-ui/react-slider';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as AspectRatioPrimitive from '@radix-ui/react-aspect-ratio';
import { NavLink } from 'react-router-dom';
import { cn } from '@/src/components/ui/nextui';
import ChevronDown from '@/src/assets/icons/ChevronDownIcon';
import ChevronRight from '@/src/assets/icons/ChevronRightIcon';
import ChevronUp from '@/src/assets/icons/ChevronUpIcon';
import Tick from '@/src/assets/icons/TickIcon';
import { ScrollArea, ScrollBar, ScrollCorner, ScrollViewport } from './ScrollArea';

export const AspectRatio = AspectRatioPrimitive.Root;

/* Popover */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> & { container?: HTMLElement }
>(({ className, align = 'center', sideOffset = 4, container, ...props }, ref) => (
  <PopoverPrimitive.Portal container={container}>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'z-[9999] min-h-[50px] min-w-[100px] overflow-hidden rounded-large border border-divider bg-content1 text-default-foreground shadow-lg outline-none',
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
));
PopoverContent.displayName = 'PopoverContent';

/* Select */
export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      'group flex h-10 w-full items-center justify-between gap-3 rounded-medium border-2 border-default bg-transparent px-3 py-2 text-sm hover:bg-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50 data-[state=open]:bg-default cursor-pointer',
      className,
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon className="flex items-center justify-center">
      <ChevronDown className="h-4 w-4 opacity-50 transition duration-200 group-data-[state=open]:rotate-180" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = 'SelectTrigger';

export const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = 'popper', align = 'center', ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        'relative z-[9999] max-h-72 min-w-[8rem] overflow-hidden rounded-medium border border-divider bg-content1 text-default-foreground shadow-xl',
        className,
      )}
      position={position}
      align={align}
      {...props}
    >
      <SelectPrimitive.ScrollUpButton className="flex h-6 cursor-default items-center justify-center bg-content1">
        <ChevronUp className="h-4 w-4" />
      </SelectPrimitive.ScrollUpButton>
      <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      <SelectPrimitive.ScrollDownButton className="flex h-6 cursor-default items-center justify-center bg-content1">
        <ChevronDown className="h-4 w-4" />
      </SelectPrimitive.ScrollDownButton>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = 'SelectContent';

export const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex w-full cursor-pointer select-none items-center rounded-small py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-default data-[highlighted]:text-default-foreground',
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Tick className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = 'SelectItem';

/* Slider */
export const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & { color?: 'primary' | 'default' | 'gradient' }
>(({ className, color = 'primary', ...props }, ref) => {
  const vals = props.value || props.defaultValue || [0];
  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn('relative flex h-8 w-full touch-none select-none items-center', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-default-200">
        <SliderPrimitive.Range
          className={cn(
            'absolute h-full',
            color === 'gradient'
              ? 'bg-gradient-to-r from-primary to-secondary'
              : 'bg-primary',
          )}
        />
      </SliderPrimitive.Track>
      {vals.map((_, idx) => (
        <SliderPrimitive.Thumb
          key={idx}
          className="block h-5 w-5 rounded-full border-2 border-primary bg-background shadow-md transition-transform hover:scale-110 focus:outline-none cursor-grab"
        />
      ))}
    </SliderPrimitive.Root>
  );
});
Slider.displayName = 'Slider';

/* Tabs (Settings) */
export const Tabs = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Root
    ref={ref}
    className={cn('flex data-[orientation=horizontal]:flex-col', className)}
    {...props}
  />
));
Tabs.displayName = 'Tabs';

export const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <ScrollArea
    type="scroll"
    scrollHideDelay={100}
    className="h-[61px] w-full rounded-bl-none sm:h-auto sm:w-[200px] sm:min-w-[200px] sm:rounded-l-small sm:rounded-r-none"
  >
    <ScrollViewport>
      <TabsPrimitive.List
        ref={ref}
        className={cn(
          'inline-flex w-full shrink-0 gap-2 sm:gap-y-3 rounded-medium bg-content1 p-[5px] focus:outline-none data-[orientation=vertical]:flex-col',
          className,
        )}
        {...props}
      />
    </ScrollViewport>
    <ScrollBar />
    <ScrollCorner />
  </ScrollArea>
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'z-10 inline-flex h-[50px] shrink-0 select-none items-center justify-center rounded-small p-3 text-default-500 outline-none hover:opacity-80 cursor-pointer data-[disabled]:cursor-not-allowed data-[orientation=vertical]:justify-start data-[state=active]:bg-default data-[state=active]:text-default-foreground',
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'min-h-[75vh] grow rounded-small outline-none sm:rounded-bl-none sm:rounded-tr-medium sm:px-[10px] xl:px-5',
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';

/* Breadcrumb */
export const Breadcrumb = ({
  items,
  className,
}: {
  items: { label: string; to: string }[];
  className?: string;
}) => (
  <nav className={cn('relative break-words', className)} aria-label="breadcrumb">
    <ol className="flex items-center">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <li key={`${item.to}-${idx}`} className="inline-flex items-center">
            <NavLink
              to={item.to}
              end
              className={cn(
                'text-sm font-medium',
                isLast
                  ? 'pointer-events-none opacity-60'
                  : 'underline-offset-4 hover:underline',
              )}
            >
              {item.label}
            </NavLink>
            {!isLast ? (
              <span className="mx-2 opacity-50" role="presentation">
                <ChevronRight className="h-4 w-4" />
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  </nav>
);
