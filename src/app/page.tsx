import { Shell } from '@/components/os/Shell';
import { readMusic, readPictures } from '@/lib/readMedia';

export default function HomePage() {
  return <Shell pictures={readPictures()} tracks={readMusic()} />;
}
