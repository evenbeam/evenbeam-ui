import { hashKey, QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/errors';
import { ME_KEY } from '../auth/session';
import { projectSelection } from '../projects/selection';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      // Retrying cannot fix a missing session or permission.
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
      // The selected project is part of every key: the requests carry it
      // (ProjectSelection.scope), so the cached data of one project never
      // shows in another.
      queryKeyHashFn: (queryKey) => hashKey([projectSelection.current, ...queryKey]),
    },
  },
});

// The user is the same in each project. With the project in this key, the
// first choice of a project looked like a lost session, and the whole frame
// (with the tour of a new user) mounted again.
queryClient.setQueryDefaults(ME_KEY, { queryKeyHashFn: hashKey });
