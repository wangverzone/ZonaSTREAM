import { useNavigate } from 'react-router-dom';
import { AuthCinemaShowcase, AuthPanel } from '@/src/components/auth/AuthModal';

const SplitAuthPageShell = ({
  mode,
}: {
  mode: 'sign-in' | 'sign-up';
}) => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[82vh] w-full items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-[840px] overflow-hidden rounded-2xl border border-white/12 bg-[#0B0B10]/95 shadow-[0_30px_100px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <AuthCinemaShowcase />
        <div className="flex flex-1 flex-col gap-4 p-6 sm:p-8">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              {mode === 'sign-up' ? 'Buat Akun ZonaSTREAM' : 'Selamat Datang Kembali'}
            </h1>
            <p className="text-xs text-zinc-400">
              {mode === 'sign-up'
                ? 'Daftar akun baru untuk menikmati ribuan tayangan HD tanpa batas.'
                : 'Masuk ke akun Anda untuk melanjutkan menonton tanpa batas.'}
            </p>
          </div>
          <AuthPanel initialTab={mode} onSuccess={() => navigate('/')} />
        </div>
      </div>
    </div>
  );
};

export const SignInPage = () => <SplitAuthPageShell mode="sign-in" />;
export const SignUpPage = () => <SplitAuthPageShell mode="sign-up" />;
