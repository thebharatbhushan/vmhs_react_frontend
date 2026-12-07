const BASE_URL = import.meta.env.VITE_API_URL;
let authHeader = "";

export function setLogin(user, password) {
  authHeader = "Basic " + btoa(`${user}:${password}`);
}

async function request(path, options = {}) {
  const res = await fetch(BASE_URL + path, {
    ...options,
    headers: {
      Authorization: authHeader,
      "X-School-Id": "1",
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(body?.message || `Request failed (${res.status})`);
  return body.data;
}

export function uploadPhotos(studentId, files) {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  return request(`/api/students/${studentId}/photos`, {
    method: "POST",
    body: form,
  });
}

export const startEmbed = (studentId) => {
  request(`/api/students/${studentId}/embed`, {
    method: "POST",
  });
};

export const getJob = (jobId) => request(`/api/jobs/${jobId}`);
