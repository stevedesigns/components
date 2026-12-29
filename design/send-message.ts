/** Example kit screen using the components in examples/basic-kit. */
const errorState = {
  root: {
    c: "Screen",
    props: {
      title: { copy: "message.title" },
      onBack: { action: "BACK" },
      footer: { c: "Button", props: { label: { copy: "message.retry" }, onPress: { action: "SEND" } } },
    },
    children: [
      { c: "Message", props: { title: { copy: "message.errorTitle" }, description: { copy: "message.errorBody" } } },
    ],
  },
};

export default {
  metadata: {
    name: "Send Message",
    version: "0.1.1",
    packageName: "@example/message-screens",
    description: "Example screens built from a host app's component kit.",
  },
  kit: "../examples/basic-kit/kit.json",
  copy: {
    "message.title": "New message",
    "message.to": "To {name}",
    "message.label": "Message",
    "message.send": "Send",
    "message.retry": "Try again",
    "message.errorTitle": "No connection",
    "message.errorBody": "Check your connection and try again.",
  },
  copyRules: { noEmDash: true, curlyApostrophes: true },
  colors: [], spacing: [], radius: [], typography: [], components: [], flows: [],
  screens: {
    MessageCompose: {
      model: { recipientName: "string", body: "string", bodyEmpty: "boolean", busy: "boolean" },
      actions: { BACK: null, SEND: null, UPDATE_BODY: "string" },
      on: {
        SEND: [
          { to: "MessageCompose.ready", when: "sent" },
          { to: "MessageCompose.errorNetwork", when: "no connection" },
        ],
      },
      cantFail: ["BACK"],
      states: {
        ready: {
          root: {
            c: "Screen",
            props: {
              title: { copy: "message.title" },
              onBack: { action: "BACK" },
              footer: {
                c: "Button",
                props: {
                  label: { copy: "message.send" },
                  onPress: { action: "SEND" },
                  disabled: { bind: "bodyEmpty" },
                  loading: { bind: "busy" },
                },
              },
            },
            children: [
              { c: "Message", props: { title: { copy: "message.to", vars: { name: { bind: "recipientName" } } } } },
              {
                c: "TextField",
                props: {
                  label: { copy: "message.label" },
                  value: { bind: "body" },
                  onChangeText: { action: "UPDATE_BODY", withValue: true },
                },
              },
            ],
          },
        },
        errorNetwork: errorState,
      },
      scenarios: {
        empty: { state: "ready", model: { recipientName: "Ana", body: "", bodyEmpty: true, busy: false } },
        filled: { state: "ready", model: { recipientName: "Ana", body: "See you at six", bodyEmpty: false, busy: false } },
        sending: { state: "ready", model: { recipientName: "Ana", body: "See you at six", bodyEmpty: false, busy: true } },
        offline: { state: "errorNetwork", model: { recipientName: "Ana", body: "See you at six", bodyEmpty: false, busy: false } },
      },
    },
  },
};
