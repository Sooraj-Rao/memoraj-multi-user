import { Suspense } from "react";

import { NotesGridSkeleton } from "@/app/components/(main)/notes/ui/skeletons";
import AllNotesPage from "./all-notes";

const Page = () => {
  return (
    <Suspense fallback={<NotesGridSkeleton />}>
      <AllNotesPage />
    </Suspense>
  );
};

export default Page;
