import { ListPage, listMetadata } from '../list-page';

export const metadata = listMetadata('post');

export default function Posts() {
  return <ListPage kind="post" />;
}
