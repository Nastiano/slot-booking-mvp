import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Repository } from '../lib/repository.ts'
import type { BookingInput, Calendar, Status } from '../lib/types.ts'

const EMPTY: Calendar = { services: [], bookings: [] }

export function useCalendar(repo: Repository) {
  const client = useQueryClient()
  const session = useQuery({ queryKey: ['slot', 'session'], queryFn: () => repo.start().then(() => true), staleTime: Infinity })
  const data = useQuery({ queryKey: ['slot', 'data'], queryFn: () => repo.load(), enabled: session.isSuccess })
  const onSettled = () => client.invalidateQueries({ queryKey: ['slot', 'data'] })
  return {
    loading: session.isPending || data.isPending,
    error: session.error ?? data.error,
    retry: () => (session.isError ? session.refetch() : data.refetch()),
    data: data.data ?? EMPTY,
    book: useMutation({ mutationFn: (input: BookingInput) => repo.book(input), onSettled }),
    setStatus: useMutation({ mutationFn: ({ id, status }: { id: string; status: Status }) => repo.setStatus(id, status), onSettled }),
    reset: useMutation({ mutationFn: () => repo.resetDemo(), onSettled }),
  }
}
