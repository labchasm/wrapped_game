import SharedQuiz from "./SharedQuiz";

export default async function Page({ params }) {
  const { id } = await params;
  return <SharedQuiz id={id} />;
}
