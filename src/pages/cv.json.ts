import type { APIRoute } from 'astro';
import { getCv } from '../lib/api';

// Same data /cv renders, from the same helper. Internal row ids are left out.
export const GET: APIRoute = async () => {
  const cv = await getCv();
  if (!cv) {
    return new Response(JSON.stringify({ error: 'CV unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '60' },
    });
  }
  const stripId = <T extends { id?: number }>({ id: _id, ...rest }: T) => rest;
  const body = {
    personal: stripId(cv.personal),
    proyectos: cv.proyectos.map(stripId),
    experiencia: cv.experiencia.map(stripId),
    educacion: cv.educacion.map(stripId),
    cursos: cv.cursos.map(stripId),
  };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
