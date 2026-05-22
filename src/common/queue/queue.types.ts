export type MetadataJobData = {
  itemId: string;
};

export type DetectTypeJobData = {
  itemId: string;
};

export type ReminderJobData = {
  itemId: string;
  userId: string;
  remindAt: Date;
};
