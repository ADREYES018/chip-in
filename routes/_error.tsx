import { HttpError } from "fresh";
import { define } from "../utils.ts";
import Logo from "../components/Logo.tsx";
import ForgetMissingGroup from "../islands/ForgetMissingGroup.tsx";

export default define.page(function ErrorPage({ error }) {
  const notFound = error instanceof HttpError && error.status === 404;

  return (
    <div class="mx-auto min-h-screen w-full max-w-[480px]">
      <header class="ink-header">
        <a
          href="/"
          class="inline-flex min-h-11 items-center text-on-header"
        >
          <Logo height={30} />
        </a>
      </header>

      <main class="px-5 pb-12">
        <section class="overlap card anim-slide-in p-6 text-center">
          <div
            class={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
              notFound
                ? "bg-canvas text-muted"
                : "bg-negative-soft text-negative"
            }`}
            aria-hidden="true"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16.5h.01" />
            </svg>
          </div>

          <h1 class="mt-4 text-[28px] leading-tight">
            {notFound ? "Nothing here" : "Something broke"}
          </h1>
          <p class="mt-2 text-[15px] text-muted">
            {notFound
              ? "That link is wrong, or the group was never created."
              : "Try again in a moment."}
          </p>
          <a href="/" class="btn btn-primary mt-6 w-full">Start a group</a>
        </section>

        {notFound && <ForgetMissingGroup />}
      </main>
    </div>
  );
});
