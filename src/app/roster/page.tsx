import { connection } from "next/server";
import { Roster } from "@/components/Roster";
import { listRecords } from "@/lib/db/records";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Class 9-B register · SikshaSaar",
};

export default async function RosterPage() {
  await connection();
  return <Roster records={listRecords()} />;
}
