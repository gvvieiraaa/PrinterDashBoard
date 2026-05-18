import { redirect } from 'next/navigation';

export default function QueuePage(): never {
  redirect('/jobs');
}
