declare module "africastalking" {
  interface ATOptions {
    apiKey: string;
    username: string;
  }

  interface SMSSendOptions {
    to: string[];
    message: string;
    from?: string;
  }

  interface SMSRecipient {
    messageId: string;
    status: string;
    number: string;
    cost: string;
  }

  interface SMSSendResponse {
    SMSMessageData: {
      Message: string;
      Recipients: SMSRecipient[];
    };
  }

  interface SMSService {
    send(options: SMSSendOptions): Promise<SMSSendResponse>;
  }

  interface ATClient {
    SMS: SMSService;
  }

  function AfricasTalking(options: ATOptions): ATClient;
  export = AfricasTalking;
}
