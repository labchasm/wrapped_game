import Restore from "./Restore";

export default async function Page({ params }) {
  const { secret } = await params;
  return <Restore secret={secret} />;
}
