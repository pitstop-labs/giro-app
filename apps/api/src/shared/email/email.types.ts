export type SendEmailType = {
  to: string[];
  subject: string;
  html: string;
  htmlVariables?: Record<string, unknown>;
  text?: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
};
