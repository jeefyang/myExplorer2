import { TransFetch } from "@common/apis/tools/transFetch";
import { userApiUrls } from "@common/apis/user";

const apiPrevUrl = '/api';

export const userFetch = new TransFetch(userApiUrls, apiPrevUrl);