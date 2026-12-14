import { Card, CardBody, Chip, Divider } from '@/src/components/ui/nextui';
import { AspectRatio } from '@/src/components/elements/Primitives';
import { MediaList } from '@/src/components/media/MediaList';
import type { IPersonDetail } from '@/src/types/media';

interface PeopleDetailProps {
  person: IPersonDetail;
  activeTab: string;
}

export const PeopleDetail = ({ person, activeTab }: PeopleDetailProps) => {
  return (
    <div className="mx-auto grid w-full max-w-screen-2xl grid-cols-1 gap-8 px-4 py-6 sm:px-8 lg:grid-cols-12">
      {/* Profil Kiri */}
      <div className="flex flex-col gap-5 lg:sticky lg:top-20 lg:col-span-4 lg:h-fit">
        <div className="mx-auto w-[220px] sm:w-[260px] lg:w-full lg:max-w-[320px]">
          <AspectRatio
            ratio={2 / 3}
            className="overflow-hidden rounded-large border border-white/[0.08] bg-[#111116] shadow-xl"
          >
            <img
              src={person.profilePath}
              alt={person.name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </AspectRatio>
        </div>

        <Card shadow="sm" className="border border-white/[0.08] bg-[#111116]">
          <CardBody className="flex flex-col gap-3 p-5 text-sm">
            <h3 className="text-lg font-bold text-foreground">Informasi Pribadi</h3>
            <Divider />
            <div>
              <p className="text-xs text-foreground/60">Dikenal Sebagai</p>
              <p className="font-semibold text-foreground">{person.knownForDepartment}</p>
            </div>
            <div>
              <p className="text-xs text-foreground/60">Jenis Kelamin</p>
              <p className="font-semibold text-foreground">
                {person.gender === 1 ? 'Perempuan' : 'Laki-laki'}
              </p>
            </div>
            <div>
              <p className="text-xs text-foreground/60">Tanggal Lahir</p>
              <p className="font-semibold text-foreground">{person.birthday}</p>
            </div>
            <div>
              <p className="text-xs text-foreground/60">Tempat Lahir</p>
              <p className="font-semibold text-foreground">{person.placeOfBirth}</p>
            </div>
            <div>
              <p className="text-xs text-foreground/60">Nama Lain</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {person.alsoKnownAs.map((alias) => (
                  <Chip key={alias} size="sm" variant="flat">
                    {alias}
                  </Chip>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Kanan: Biografi, Karya Terkenal, Kredit, Foto */}
      <div className="flex flex-col gap-8 lg:col-span-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground sm:text-4xl">{person.name}</h1>
        </div>

        {(activeTab === 'overview' || activeTab === '') && (
          <>
            <div className="flex flex-col gap-2">
              <h3 className="text-xl font-bold text-foreground">Biografi</h3>
              <p className="text-sm leading-relaxed text-foreground/80 sm:text-base">
                {person.biography}
              </p>
            </div>

            <MediaList
              items={person.credits}
              listName="Karya Terkenal"
              listType="slider-card"
              navigationButtons
            />
          </>
        )}

        {activeTab === 'credits' && (
          <MediaList
            items={person.credits}
            listName="Filmografi & Kredit"
            listType="grid"
            showListTypeChangeButton
          />
        )}

        {activeTab === 'media' && (
          <div className="flex flex-col gap-4">
            <h3 className="text-xl font-bold text-foreground">Galeri Foto</h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {person.photos.map((src, idx) => (
                <AspectRatio
                  key={`${src}-${idx}`}
                  ratio={2 / 3}
                  className="overflow-hidden rounded-large border border-white/[0.08]"
                >
                  <img
                    src={src}
                    alt={person.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </AspectRatio>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PeopleDetail;
