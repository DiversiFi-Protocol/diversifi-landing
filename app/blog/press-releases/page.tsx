import { ListPage, listMetadata } from '../list-page';

export const metadata = listMetadata('press-release');

export default function PressReleases() {
  return <ListPage kind="press-release" />;
}
