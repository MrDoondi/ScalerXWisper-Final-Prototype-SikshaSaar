import { connection } from "next/server";
import { RemindersScreen } from "@/components/RemindersScreen";
import { listDue } from "@/lib/db/reminders";
import { listRecords } from "@/lib/db/records";
import { buildReminderRows } from "@/lib/notes/reminders";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Reminders · SikshaSaar",
};

export default async function RemindersPage() {
  await connection();
  const records = listRecords();
  const due = listDue().map((item) => ({ id: item.id, text: item.text, when: item.when }));
  const rows = buildReminderRows(records, CLASS_STUDENTS);
  return <RemindersScreen due={due} rows={rows} />;
}
