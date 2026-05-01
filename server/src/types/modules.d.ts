/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * 模块类型声明
 * 为无类型定义的三方库提供类型声明
 */

// 为 sql.js 提供基本类型
declare module 'sql.js' {
  interface SqlJsStatic {
    Database: new (data?: ArrayLike<number> | Buffer | null) => Database;
  }
  interface Database {
    run(sql: string, params?: any[]): any;
    exec(sql: string): any;
    prepare(sql: string): Statement;
    export(): Uint8Array;
    close(): void;
  }
  interface Statement {
    get(params?: any[]): any;
    all(params?: any[]): any[];
    run(params?: any[]): { changes: number };
    free(): void;
    bind(params?: any[]): boolean;
    step(): boolean;
  }
  export default function initSqlJs(config?: any): Promise<SqlJsStatic>;
}

declare module 'dictionary-en' {
  const dictionaryEn: (callback: (err: Error | null, dic: Buffer) => void) => void;
  export default dictionaryEn;
}

export {};
