import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Accordion,
  AccordionItem,
  Button,
  Card,
  CardBody,
  Chip,
  Divider,
  Kbd,
  Switch,
  cn,
} from '@/src/components/ui/nextui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/src/components/elements/Primitives';
import { useTheme } from '@/src/context/ThemeProvider';
import { changeLanguage } from '@/src/i18n';
import { useSoraSettings } from '@/src/hooks/useLocalStorage';
import { useMediaQuery } from '@/src/hooks/useHelpers';
import {
  languages,
  listCustomThemeColors,
  listDefaultThemeColors,
  listListLoadingType,
  listListViewType,
  listSidebarActiveStyleMode,
  listSubtitleBackgroundColor,
  listSubtitleBackgroundOpacity,
  listSubtitleFontColor,
  listSubtitleFontSize,
  listSubtitleTextEffects,
  listSubtitleWindowColor,
  listSubtitleWindowOpacity,
  settingsTab,
} from '@/src/constants/settings';
import { getSubtitleCssVars } from '@/src/components/elements/player/playerStyles';
import InfoIcon from '@/src/assets/icons/InfoIcon';
import BrushIcon from '@/src/assets/icons/BrushIcon';
import PlayIcon from '@/src/assets/icons/PlayIcon';
import SettingsIcon from '@/src/assets/icons/SettingsIcon';

const ACCENT_PREVIEW_COLOR: Record<string, string> = {
  blue: '#0072F5',
  red: '#E11D48',
  yellow: '#F5A524',
  green: '#17C964',
  cyan: '#06B6D4',
  purple: '#7828C8',
  pink: '#FF4ECD',
};

const ACCENT_LABEL_ID: Record<string, string> = {
  blue: 'Biru',
  red: 'Merah Sinema',
  yellow: 'Kuning Emas',
  green: 'Hijau',
  cyan: 'Sian',
  purple: 'Ungu Elektrik',
  pink: 'Merah Muda',
};

const LANGUAGE_LABEL: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  fr: 'Français',
  vi: 'Tiếng Việt',
};

const HOTKEYS = [
  { keys: ['Spasi', 'K'], action: 'Putar / Jeda video' },
  { keys: ['F'], action: 'Aktifkan / Keluar layar penuh' },
  { keys: ['M'], action: 'Bisukan / Nyalakan suara' },
  { keys: ['C'], action: 'Tampilkan / Sembunyikan subtitle' },
  { keys: ['←', 'J'], action: 'Mundur 10 detik' },
  { keys: ['→', 'L'], action: 'Maju 10 detik' },
  { keys: ['↑', '↓'], action: 'Naikkan / Turunkan volume' },
  { keys: ['0 - 9'], action: 'Lompat ke 0% – 90% durasi video' },
];

export const SettingsPage = () => {
  const { t, i18n } = useTranslation('settings');
  const { theme, setTheme } = useTheme();
  const settings = useSoraSettings();
  const isSm = useMediaQuery('(max-width: 650px)');

  const isDarkBase = theme === 'dark' || theme.startsWith('dark-');

  const applyMode = (mode: 'light' | 'dark') => {
    const color = settings.currentThemeColor.value;
    if (color && color !== 'blue') {
      setTheme(`${mode}-${color}`);
    } else {
      setTheme(mode);
    }
  };

  const applyAccent = (color: string) => {
    settings.currentThemeColor.set(color);
    const mode = isDarkBase ? 'dark' : 'light';
    setTheme(color === 'blue' ? mode : `${mode}-${color}`);
  };

  const subtitleVars = getSubtitleCssVars({
    fontColor: settings.currentSubtitleFontColor.value,
    fontSize: settings.currentSubtitleFontSize.value,
    backgroundColor: settings.currentSubtitleBackgroundColor.value,
    backgroundOpacity: settings.currentSubtitleBackgroundOpacity.value,
    windowColor: settings.currentSubtitleWindowColor.value,
    windowOpacity: settings.currentSubtitleWindowOpacity.value,
    textEffect: settings.currentSubtitleTextEffects.value,
  });

  const handleResetAll = () => {
    localStorage.clear();
    setTheme('dark');
    toast.success('Seluruh preferensi ZonaSTREAM dikembalikan ke pengaturan awal');
    window.location.reload();
  };

  return (
    <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-6 px-3 py-6 sm:px-6 xl:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t('settings') || 'Pengaturan'}</h1>
          <p className="text-sm text-foreground/65">
            Sesuaikan tema sinema, tata letak navigasi, tampilan katalog, dan kontrol pemutar video.
          </p>
        </div>
        <Button color="danger" variant="flat" size="sm" onPress={handleResetAll}>
          Atur Ulang Semua
        </Button>
      </div>

      <Tabs
        defaultValue="general-tab"
        orientation={isSm ? 'horizontal' : 'vertical'}
        className="w-full gap-6"
      >
        <TabsList>
          {settingsTab.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} className="gap-2.5">
              {tab.id === 'general-tab' && <SettingsIcon width={18} height={18} />}
              {tab.id === 'appearance-tab' && <BrushIcon width={18} height={18} />}
              {tab.id === 'player-tab' && <PlayIcon width={18} height={18} />}
              {tab.id === 'about-tab' && <InfoIcon width={18} height={18} />}
              <span className="capitalize">{t(tab.title) || tab.title}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* TAB UMUM */}
        <TabsContent value="general-tab" className="flex flex-col gap-5">
          <Card shadow="sm" className="border border-white/[0.08] bg-[#111116]">
            <CardBody className="flex flex-col gap-5 p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h4 className="text-base font-bold text-foreground">
                    {t('language') || 'Bahasa Antarmuka'}
                  </h4>
                  <p className="text-xs text-foreground/65">
                    Pilih bahasa tampilan utama aplikasi ZonaSTREAM
                  </p>
                </div>
                <div className="w-[200px]">
                  <Select
                    value={i18n.language}
                    onValueChange={(lng) => {
                      changeLanguage(lng);
                      toast.success(`Bahasa diubah ke ${LANGUAGE_LABEL[lng] || lng.toUpperCase()}`);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lng) => (
                        <SelectItem key={lng} value={lng}>
                          {LANGUAGE_LABEL[lng] || lng.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Divider />

              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-bold text-foreground">Tampilkan Jejak Navigasi</h4>
                  <p className="text-xs text-foreground/65">
                    Tampilkan penunjuk jalur halaman pada bilah atas (breadcrumb)
                  </p>
                </div>
                <Switch
                  isSelected={settings.isShowBreadcrumb.value}
                  onValueChange={settings.isShowBreadcrumb.set}
                />
              </div>

              <Divider />

              <div className="flex items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-bold text-foreground">Tampilkan Paginasi Atas</h4>
                  <p className="text-xs text-foreground/65">
                    Tampilkan navigasi nomor halaman di bagian atas daftar katalog selain di bawah
                  </p>
                </div>
                <Switch
                  isSelected={settings.isShowTopPagination.value}
                  onValueChange={settings.isShowTopPagination.set}
                />
              </div>
            </CardBody>
          </Card>
        </TabsContent>

        {/* TAB TAMPILAN */}
        <TabsContent value="appearance-tab" className="flex flex-col gap-6">
          <Accordion>
            <AccordionItem title="Tema & Palet Warna Sinema" defaultOpen>
              <div className="flex flex-col gap-5 py-2">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Mode Dasar</p>
                    <p className="text-xs text-foreground/60">
                      Beralih antara mode Terang dan Gelap Sinema (#09090B)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      color={!isDarkBase ? 'primary' : 'default'}
                      variant={!isDarkBase ? 'solid' : 'flat'}
                      onPress={() => applyMode('light')}
                    >
                      Terang
                    </Button>
                    <Button
                      size="sm"
                      color={isDarkBase ? 'primary' : 'default'}
                      variant={isDarkBase ? 'solid' : 'flat'}
                      onPress={() => applyMode('dark')}
                    >
                      Gelap
                    </Button>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-foreground">Warna Aksen</p>
                  <div className="flex flex-wrap gap-2">
                    {listDefaultThemeColors.map((color) => (
                      <Button
                        key={color}
                        size="sm"
                        variant={settings.currentThemeColor.value === color ? 'bordered' : 'flat'}
                        color={settings.currentThemeColor.value === color ? 'primary' : 'default'}
                        onPress={() => applyAccent(color)}
                        startContent={
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: ACCENT_PREVIEW_COLOR[color] }}
                          />
                        }
                      >
                        {ACCENT_LABEL_ID[color] || color}
                      </Button>
                    ))}
                  </div>
                </div>

                <Divider />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Tampilkan 26 Tema Kustom Tambahan
                    </p>
                    <p className="text-xs text-foreground/60">
                      Aktifkan palet eksklusif (Synthwave, Dracula, Cyberpunk, Luxury, dll.)
                    </p>
                  </div>
                  <Switch
                    isSelected={!settings.isLightDarkThemeOnly.value}
                    onValueChange={(v) => settings.isLightDarkThemeOnly.set(!v)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-5">
                  {listCustomThemeColors.map((customTheme) => (
                    <button
                      key={customTheme}
                      type="button"
                      onClick={() => {
                        settings.isLightDarkThemeOnly.set(false);
                        setTheme(customTheme);
                      }}
                      className={cn(
                        customTheme,
                        'flex cursor-pointer flex-col gap-2 rounded-medium border bg-background p-2.5 text-left text-foreground transition-all',
                        theme === customTheme
                          ? 'border-primary ring-2 ring-primary'
                          : 'border-divider hover:border-primary/70',
                      )}
                    >
                      <span className="text-xs font-bold capitalize">{customTheme}</span>
                      <div className="flex gap-1">
                        <span className="h-3 w-3 rounded-full bg-primary" />
                        <span className="h-3 w-3 rounded-full bg-secondary" />
                        <span className="h-3 w-3 rounded-full bg-content2" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </AccordionItem>

            <AccordionItem title="Tata Letak Bilah Samping & Navigasi" defaultOpen>
              <div className="flex flex-col gap-4 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Mode Bilah Samping Mini</span>
                  <Switch
                    isSelected={settings.sidebarMiniMode.value}
                    onValueChange={settings.sidebarMiniMode.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Perluas Otomatis Saat Disorot</span>
                  <Switch
                    isSelected={settings.sidebarHoverMode.value}
                    onValueChange={settings.sidebarHoverMode.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Bilah Samping Mengambang (Boxed)</span>
                  <Switch
                    isSelected={settings.sidebarBoxedMode.value}
                    onValueChange={settings.sidebarBoxedMode.set}
                  />
                </div>
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <span className="text-sm font-medium">Gaya Menu Aktif</span>
                  <div className="w-[200px]">
                    <Select
                      value={settings.sidebarStyleMode.value}
                      onValueChange={settings.sidebarStyleMode.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSidebarActiveStyleMode.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </AccordionItem>

            <AccordionItem title="Preferensi Daftar & Banner">
              <div className="flex flex-col gap-4 py-2">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <span className="text-sm font-medium">Tampilan Katalog Bawaan</span>
                  <div className="w-[180px]">
                    <Select
                      value={settings.listViewType.value}
                      onValueChange={(v) =>
                        settings.listViewType.set(v as 'card' | 'detail' | 'table')
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listListViewType.map((v) => (
                          <SelectItem key={v} value={v}>
                            {v === 'card' ? 'Kartu Poster' : v === 'detail' ? 'Detail' : 'Daftar Tabel'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <span className="text-sm font-medium">Mode Muat Daftar</span>
                  <div className="w-[180px]">
                    <Select
                      value={settings.listLoadingType.value}
                      onValueChange={settings.listLoadingType.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listListLoadingType.map((v) => (
                          <SelectItem key={v} value={v}>
                            {v === 'pagination' ? 'Halaman' : 'Gulir Tak Terbatas'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Putar Trailer Otomatis di Banner</span>
                  <Switch
                    isSelected={settings.isPlayTrailer.value}
                    onValueChange={settings.isPlayTrailer.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Bisukan Trailer di Banner</span>
                  <Switch
                    isSelected={settings.isMutedTrailer.value}
                    onValueChange={settings.isMutedTrailer.set}
                  />
                </div>
              </div>
            </AccordionItem>
          </Accordion>
        </TabsContent>

        {/* TAB PEMUTAR */}
        <TabsContent value="player-tab" className="flex flex-col gap-6">
          <Accordion>
            <AccordionItem title="Tampilan Subtitle" defaultOpen>
              <div className="flex flex-col gap-5 py-2">
                <div
                  style={subtitleVars}
                  className="relative flex h-36 w-full items-end justify-center overflow-hidden rounded-large bg-gradient-to-br from-zinc-900 via-[#111116] to-black p-6"
                >
                  <div
                    className="rounded-small px-3 py-1 text-center font-medium"
                    style={{
                      backgroundColor: 'var(--art-subtitle-window-color)',
                    }}
                  >
                    <span
                      style={{
                        color: 'var(--art-subtitle-color)',
                        fontSize: 'var(--art-subtitle-font-size)',
                        backgroundColor: 'var(--art-subtitle-bg-color)',
                        textShadow: 'var(--art-subtitle-text-shadow)',
                        padding: '2px 6px',
                      }}
                    >
                      Pratinjau Subtitle ZonaSTREAM — Streaming HD Tanpa Batas
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Warna Huruf</span>
                    <Select
                      value={settings.currentSubtitleFontColor.value}
                      onValueChange={settings.currentSubtitleFontColor.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleFontColor.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Ukuran Huruf</span>
                    <Select
                      value={settings.currentSubtitleFontSize.value}
                      onValueChange={settings.currentSubtitleFontSize.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleFontSize.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Warna Latar Teks</span>
                    <Select
                      value={settings.currentSubtitleBackgroundColor.value}
                      onValueChange={settings.currentSubtitleBackgroundColor.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleBackgroundColor.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Transparansi Latar</span>
                    <Select
                      value={settings.currentSubtitleBackgroundOpacity.value}
                      onValueChange={settings.currentSubtitleBackgroundOpacity.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleBackgroundOpacity.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Warna Kotak Subtitle</span>
                    <Select
                      value={settings.currentSubtitleWindowColor.value}
                      onValueChange={settings.currentSubtitleWindowColor.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleWindowColor.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-foreground/70">Transparansi Kotak</span>
                    <Select
                      value={settings.currentSubtitleWindowOpacity.value}
                      onValueChange={settings.currentSubtitleWindowOpacity.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleWindowOpacity.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-foreground/70">Efek Tepi Teks</span>
                    <Select
                      value={settings.currentSubtitleTextEffects.value}
                      onValueChange={settings.currentSubtitleTextEffects.set}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {listSubtitleTextEffects.map((e) => (
                          <SelectItem key={e} value={e}>
                            {e}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </AccordionItem>

            <AccordionItem title="Fitur & Perilaku Pemutar Video" defaultOpen>
              <div className="grid grid-cols-1 gap-4 py-2 sm:grid-cols-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Tampilkan Subtitle Otomatis</span>
                  <Switch
                    isSelected={settings.autoShowSubtitle.value}
                    onValueChange={settings.autoShowSubtitle.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Putar Video Otomatis</span>
                  <Switch
                    isSelected={settings.isAutoPlay.value}
                    onValueChange={settings.isAutoPlay.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Lanjut Episode Berikutnya Otomatis</span>
                  <Switch
                    isSelected={settings.isAutoPlayNextEpisode.value}
                    onValueChange={settings.isAutoPlayNextEpisode.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Tombol Lewati Pembukaan / Penutupan</span>
                  <Switch
                    isSelected={settings.isShowSkipOpEdButton.value}
                    onValueChange={settings.isShowSkipOpEdButton.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Lewati Pembukaan / Penutupan Otomatis</span>
                  <Switch
                    isSelected={settings.isAutoSkipOpEd.value}
                    onValueChange={settings.isAutoSkipOpEd.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Mode Gambar-dalam-Gambar (PiP)</span>
                  <Switch
                    isSelected={settings.isPicInPic.value}
                    onValueChange={settings.isPicInPic.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Tombol Tangkap Layar</span>
                  <Switch
                    isSelected={settings.isScreenshot.value}
                    onValueChange={settings.isScreenshot.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Bilah Progres Mini</span>
                  <Switch
                    isSelected={settings.isMiniProgressBar.value}
                    onValueChange={settings.isMiniProgressBar.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Ulangi Video (Loop)</span>
                  <Switch
                    isSelected={settings.isLoop.value}
                    onValueChange={settings.isLoop.set}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Lanjutkan Posisi Terakhir Otomatis</span>
                  <Switch
                    isSelected={settings.isAutoPlayback.value}
                    onValueChange={settings.isAutoPlayback.set}
                  />
                </div>
              </div>
            </AccordionItem>

            <AccordionItem title="Pintasan Papan Ketik">
              <div className="flex flex-col gap-2.5 py-2">
                {HOTKEYS.map((hk) => (
                  <div
                    key={hk.action}
                    className="flex items-center justify-between rounded-medium bg-white/[0.04] px-3 py-2 text-sm"
                  >
                    <span className="text-foreground/85">{hk.action}</span>
                    <div className="flex gap-1.5">
                      {hk.keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </AccordionItem>
          </Accordion>
        </TabsContent>

        {/* TAB TENTANG */}
        <TabsContent value="about-tab">
          <Card shadow="sm" className="border border-white/[0.08] bg-[#111116]">
            <CardBody className="flex flex-col gap-4 p-6">
              <div className="flex items-center gap-3">
                <span className="bg-gradient-to-r from-[#E11D48] via-[#F97316] to-[#FB7185] bg-clip-text text-4xl font-extrabold tracking-tight text-transparent">
                  ZonaSTREAM
                </span>
                <Chip color="primary" variant="flat" size="sm">
                  Platform Streaming Sinema HD
                </Chip>
              </div>
              <p className="text-sm leading-relaxed text-foreground/80">
                ZonaSTREAM adalah platform streaming modern untuk menikmati Film, Serial TV, Anime,
                dan Donghua pilihan dalam antarmuka sinema gelap yang elegan. Dilengkapi pemutar
                video sinema yang responsif, pilihan server streaming berkecepatan tinggi, subtitle
                multi-bahasa, riwayat tontonan, serta daftar tonton pribadi.
              </p>
              <Divider />
              <div className="flex flex-wrap gap-2">
                <Chip variant="flat" size="sm">Tampilan Sinema Gelap</Chip>
                <Chip variant="flat" size="sm">Anime &amp; Donghua HD</Chip>
                <Chip variant="flat" size="sm">Pemutar HD Multi-Server</Chip>
                <Chip variant="flat" size="sm">Keamanan Akun Terverifikasi</Chip>
                <Chip variant="flat" size="sm">100% Bahasa Indonesia</Chip>
              </div>
            </CardBody>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SettingsPage;
