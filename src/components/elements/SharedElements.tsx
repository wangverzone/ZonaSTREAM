import { useRef, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Button, Input } from '@/src/components/ui/nextui';
import { useMediaQuery } from '@/src/hooks/useHelpers';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import {
  ScrollArea,
  ScrollBar,
  ScrollCorner,
  ScrollViewport,
} from '@/src/components/elements/ScrollArea';
import ViewGridCard from '@/src/assets/icons/ViewGridCardIcon';
import ViewGridDetail from '@/src/assets/icons/ViewGridDetailIcon';
import ViewGridTable from '@/src/assets/icons/ViewGridTableIcon';
import AnilistStatIcon from '@/src/assets/icons/AnilistStatIcon';
import StarIcon from '@/src/assets/icons/StarIcon';
import { cn } from '@/src/components/ui/nextui';
import { useState } from 'react';

export interface ITabProps {
  pages?: {
    pageName: string;
    pageLink: string;
  }[];
  linkTo?: string;
}

export const TabLink = ({ pages, linkTo = '' }: ITabProps) => {
  const { t } = useTranslation();
  const location = useLocation();
  const underlineRef = useRef<HTMLDivElement>(null);
  const isSm = useMediaQuery('(max-width: 650px)');

  useEffect(() => {
    const timer = setTimeout(() => {
      underlineRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <ScrollArea
      type={isSm ? 'scroll' : 'hover'}
      scrollHideDelay={100}
      className="z-[2] w-full border-b border-divider"
    >
      <ScrollViewport>
        <div className="flex focus:outline-none">
          {pages?.map((page) => {
            const target =
              page.pageLink === '/'
                ? linkTo || '/'
                : `${linkTo.replace(/\/$/, '')}/${page.pageLink.replace(/^\//, '')}`;
            return (
              <NavLink
                key={page.pageLink}
                to={target}
                end={page.pageLink === '/'}
                className="relative z-10 flex h-12 shrink-0 items-center justify-center rounded-large p-4 outline-none hover:opacity-80"
              >
                {({ isActive }) => (
                  <>
                    <h6 className="font-semibold">{t(page.pageName)}</h6>
                    {isActive ? (
                      <motion.div
                        ref={underlineRef}
                        layoutId="sora-tab-underline"
                        className="absolute bottom-0 h-1 w-1/2 overflow-hidden rounded-small bg-default-foreground"
                      />
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </ScrollViewport>
      <ScrollBar orientation="horizontal" className="opacity-30" />
      <ScrollCorner />
    </ScrollArea>
  );
};

export const ListViewChangeButton = () => {
  const { listViewType } = useSoraSettings();
  return (
    <div className="inline-flex items-center overflow-hidden rounded-medium border border-divider">
      <Button
        type="button"
        onPress={() => listViewType.set('card')}
        isIconOnly
        radius="none"
        color={listViewType.value === 'card' ? 'primary' : 'default'}
        variant={listViewType.value === 'card' ? 'solid' : 'light'}
      >
        <ViewGridCard width={24} height={24} />
      </Button>
      <Button
        type="button"
        onPress={() => listViewType.set('detail')}
        isIconOnly
        radius="none"
        color={listViewType.value === 'detail' ? 'primary' : 'default'}
        variant={listViewType.value === 'detail' ? 'solid' : 'light'}
      >
        <ViewGridDetail width={24} height={24} />
      </Button>
      <Button
        type="button"
        onPress={() => listViewType.set('table')}
        isIconOnly
        radius="none"
        color={listViewType.value === 'table' ? 'primary' : 'default'}
        variant={listViewType.value === 'table' ? 'solid' : 'light'}
      >
        <ViewGridTable width={24} height={24} />
      </Button>
    </div>
  );
};

export const Rating = ({
  rating,
  ratingType,
  color,
  className,
  showStarIcon,
}: {
  rating: number | string | undefined;
  ratingType?: 'movie' | 'tv' | 'anime' | 'donghua' | 'people';
  color?: string;
  className?: string;
  showStarIcon?: boolean;
}) => {
  const num = Number(rating);
  const isTenScale = !Number.isNaN(num) && num <= 10;

  if (ratingType === 'movie' || ratingType === 'tv' || isTenScale) {
    return (
      <div className={cn('flex flex-row items-center gap-x-1.5', className)}>
        <StarIcon fill="#F59E0B" filled width={15} height={15} />
        <p className="text-sm font-semibold" style={color ? { color } : undefined}>
          {isTenScale ? num.toFixed(1) : rating}
        </p>
      </div>
    );
  }
  return (
    <div className={cn('flex flex-row items-center gap-x-2', className)}>
      {num > 75 ? (
        <AnilistStatIcon stat="good" />
      ) : num > 60 ? (
        <AnilistStatIcon stat="average" />
      ) : (
        <AnilistStatIcon stat="bad" />
      )}
      <p className="text-sm font-medium" style={color ? { color } : undefined}>
        {rating}%
      </p>
    </div>
  );
};

export const SearchForm = ({
  onSubmit,
  textPlaceHolder,
  textHelper,
  textOnButton,
  defaultValue = '',
}: {
  onSubmit: (value: string) => void;
  textPlaceHolder?: string;
  textHelper?: string;
  textOnButton: string;
  defaultValue?: string;
}) => {
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(value.trim());
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-4 mt-8 flex w-full max-w-3xl flex-row items-start justify-center gap-4 px-3"
    >
      <Input
        value={value}
        onValueChange={setValue}
        isClearable
        onClear={() => setValue('')}
        placeholder={textPlaceHolder}
        variant="faded"
        size="lg"
        description={textHelper}
      />
      <Button color="primary" type="submit" size="lg" className="h-12 shrink-0 px-6">
        {textOnButton}
      </Button>
    </form>
  );
};
