export type Review = {
  id: number;
  rating: number;
  title: string | null;
  body: string;
  author: string; // first name and initial, e.g. "Ada B."
  createdAt: string;
};

export type ProductReviews = {
  // stars[0] is how many 5-star reviews, down to stars[4] for 1-star
  summary: { average: number | null; count: number; stars: number[] };
  reviews: Review[];
  pageSize: number;
};

export type ReviewEligibility = {
  canReview: boolean;
  reason: 'NOT_FOUND' | 'NOT_DELIVERED' | 'ALREADY_REVIEWED' | null;
  existing: { status: 'pending' | 'approved' | 'rejected' } | null;
};

export type StaffReview = {
  id: number;
  rating: number;
  title: string | null;
  body: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  productName: string;
  productSlug: string;
  author: string;
  email: string;
};
