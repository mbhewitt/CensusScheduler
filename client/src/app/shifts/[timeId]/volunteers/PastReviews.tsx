import { Typography } from "@mui/material";

import { WrittenBy } from "@/components/general/WrittenBy";
import type { IResShiftVolunteerRowItem } from "@/components/types/shifts";
import { legendList } from "@/constants";

// #940 R5: earlier reviews from this same shift
export const PastReviews = ({
  pastReviews,
}: {
  pastReviews: IResShiftVolunteerRowItem["pastReviews"];
}) =>
  pastReviews.length > 0 && (
    <div>
      <Typography variant="subtitle2">Earlier on this shift</Typography>
      {pastReviews.map((pastReview) => (
        <Typography
          component="div"
          key={`${pastReview.date}-${pastReview.position}`}
          variant="body2"
        >
          {pastReview.date}, {pastReview.position}:{" "}
          {pastReview.rating ? legendList[5 - pastReview.rating] : "—"}
          {pastReview.notes && ` — ${pastReview.notes}`}
          <WrittenBy written={pastReview.written} />
        </Typography>
      ))}
    </div>
  );
