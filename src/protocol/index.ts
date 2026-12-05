import type { AppMethods } from './app';
import type { ShellMethods } from './shell';

export * from './common';
export * from './app';
export * from './shell';
export * from './events';

/** Every IPC method the host answers, merged from all domains. */
export type Methods = AppMethods & ShellMethods;
export type Method = keyof Methods;