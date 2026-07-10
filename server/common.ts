import fs from "fs";
import path from "path";


export const dataFolderUrl = "./data";
export const dbFile = "data.sqlite";

if (!fs.existsSync(dataFolderUrl)) {
    fs.mkdirSync(dataFolderUrl, { recursive: true });
}