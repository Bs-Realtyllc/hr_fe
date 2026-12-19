import GuestJoinPage from './GuestJoinPage';

export default function JoinMeetingPage({ params }: { params: { meetingId: string } }) {
  return <GuestJoinPage meetingId={params.meetingId} />;
}
