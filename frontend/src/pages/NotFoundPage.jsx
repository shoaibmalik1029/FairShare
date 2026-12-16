import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="splitnest-canvas flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="glass-surface max-w-md rounded-3xl p-8">
        <p className="text-6xl font-extrabold text-[#087F75] dark:text-[#2BB896]">
          404
        </p>
        <h1 className="mt-3 text-2xl font-bold text-[#172B4D] dark:text-white">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link to="/households" className="mt-6 inline-block">
          <Button>Back to SplitNest</Button>
        </Link>
      </div>
    </div>
  );
}
