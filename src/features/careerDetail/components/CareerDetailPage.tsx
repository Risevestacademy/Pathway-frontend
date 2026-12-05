import type { ReactNode } from "react";

export default function CareerDetailPage({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main id="main-content" className="flex flex-1 flex-col">
      <div
        className="
          mx-auto w-full md:px-8
          px-page-mobile pt-6 pb-16
          sm:px-page-tablet
          lg:pt-10
        "
      >
        {children}
      </div>
    </main>
  );
}
