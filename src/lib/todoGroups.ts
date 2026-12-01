import type { DateKey } from '@/lib/dates';
import { compareTodos, type Todo } from '@/store/todos';

/** The order of todos across days: by the day they're due, then as in a day's list. */
export function compareByDueDate(a: Todo, b: Todo): number {
  return a.dueDate.localeCompare(b.dueDate) || compareTodos(a, b);
}

/** Todos already in order (compareByDueDate), split by the day they're due. */
export function groupByDueDate(todos: readonly Todo[]): { day: DateKey; data: Todo[] }[] {
  const days = new Map<DateKey, Todo[]>();
  for (const todo of todos) {
    const list = days.get(todo.dueDate);
    if (list) list.push(todo);
    else days.set(todo.dueDate, [todo]);
  }
  return [...days].map(([day, data]) => ({ day, data }));
}
