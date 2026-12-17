import { AsyncLocalStorage } from "node:async_hooks";
import db from "../database/db.js";

// Requests share one SQLite connection. Hold its place in the queue until the
// entire transaction finishes, while allowing that transaction's own queries through.
const transactionContext = new AsyncLocalStorage();
let connectionReady = Promise.resolve();

function useConnection(operation) {
    if (transactionContext.getStore()) return operation();
    const result = connectionReady.then(operation);
    connectionReady = result.catch(() => {});
    return result;
}

function queryAll(sql, params = []) {
    return useConnection(() => new Promise((resolve, reject) => {
        db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows)));
    }));
}

function queryGet(sql, params = []) {
    return useConnection(() => new Promise((resolve, reject) => {
        db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row)));
    }));
}

function queryRun(sql, params = []) {
    return useConnection(() => new Promise((resolve, reject) => {
        db.run(sql, params, function (error) {
            error ? reject(error) : resolve(this);
        });
    }));
}

function withTransaction(transactionBody) {
    return useConnection(() => transactionContext.run(true, async () => {
        await queryRun('BEGIN TRANSACTION');
        try {
            const result = await transactionBody();
            await queryRun('COMMIT');
            return result;
        } catch (err) {
            try { await queryRun('ROLLBACK'); }
            catch (e) { err.rollbackError = e; }
            throw err;
        }
    }));
}

export { queryAll, queryGet, queryRun, withTransaction }