import { HttpError } from "fresh";
import { define } from "../utils.ts";
import ForgetMissingGroup from "../islands/ForgetMissingGroup.tsx";

export default define.page(function ErrorPage({ error }) {
  const notFound = error instanceof HttpError && error.status === 404;

  return (
    <main class="mx-auto flex min-h-screen w-full max-w-[480px] flex-col justify-center px-5 text-center">
      <h1 class="text-[32px]">
        {notFound ? "Nothing here" : "Something broke"}
      </h1>
      <p class="mt-2 text-[15px] text-muted">
        {notFound
          ? "That link is wrong, or the group was never created."
          : "Try again in a moment."}
      </p>
      <a href="/" class="btn btn-primary mt-6">Start a group</a>
      {notFound && <ForgetMissingGroup />}
    </main>
  );
});
