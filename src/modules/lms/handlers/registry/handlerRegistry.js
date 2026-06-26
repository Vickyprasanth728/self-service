const handlerFactories = new Map();

export const registerHandler = (communicationType, factory) => {
  handlerFactories.set(communicationType.toUpperCase(), factory);
};

export const getHandlerFactory = (communicationType) =>
  handlerFactories.get(communicationType.toUpperCase());
