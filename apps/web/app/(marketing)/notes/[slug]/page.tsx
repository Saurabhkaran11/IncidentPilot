import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { NOTES, findNote } from '../../../../src/content/notes';
import { NotePage } from '../../../../src/views/Notes';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return NOTES.map((note) => ({ slug: note.slug }));
}

// Any other slug is the not-found page.
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const note = findNote(slug);
  return { title: note ? note.title : 'Page not found' };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!findNote(slug)) notFound();
  return <NotePage slug={slug} />;
}
