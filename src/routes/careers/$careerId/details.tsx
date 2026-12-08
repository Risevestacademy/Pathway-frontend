import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/careers/$careerId/details")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/careers/$careerId",
      params,
      search: { tab: "projection" },
      replace: true,
    });
  },
});
