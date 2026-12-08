import { useRef, useState, type ComponentProps } from "react";
import { useCareerDetails } from "@/features/explore/hooks/useCareerDetails";
import { useInView } from "@/features/landing/hooks/useInView";
import { PathwayCard } from "./PathwayCard";

/**
 * A PathwayCard that reads its career's field and skills only when it nears the
 * screen: the list carries neither, and a request for every career at once is a
 * lot for a page most people only partly scroll.
 */
export function LazyPathwayCard(props: Omit<ComponentProps<typeof PathwayCard>, "detail">) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { rootMargin: "200px" });
  // Once seen, it keeps what it read after scrolling away.
  const [seen, setSeen] = useState(false);
  if (inView && !seen) setSeen(true);
  const { id } = props.career;
  const details = useCareerDetails(seen && !props.isRetired ? [id] : []);

  return (
    <div ref={ref} className="h-full">
      <PathwayCard {...props} detail={details.get(id)} />
    </div>
  );
}
