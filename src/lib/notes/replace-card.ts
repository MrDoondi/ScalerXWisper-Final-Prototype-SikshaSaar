export type StoredCard = {
  text: string;
  studentIds: string[];
};

export type CardRecord = {
  id: string;
  cards: StoredCard[];
};

/** Returns a new list with one card's text replaced. Returns null when that card is not found. */
export function replaceOneCard<T extends CardRecord>(
  records: readonly T[],
  recordId: string,
  studentId: string,
  from: string,
  text: string,
): T[] | null {
  const record = records.find((item) => item.id === recordId);
  if (!record) {
    return null;
  }
  const index = record.cards.findIndex(
    (card) => card.text === from && card.studentIds.includes(studentId),
  );
  if (index < 0) {
    return null;
  }
  return records.map((item) => {
    if (item.id !== recordId) {
      return item;
    }
    return {
      ...item,
      cards: item.cards.map((card, cardIndex) => (cardIndex === index ? { ...card, text } : card)),
    };
  });
}
