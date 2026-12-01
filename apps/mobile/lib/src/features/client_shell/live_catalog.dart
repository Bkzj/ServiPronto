import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'category_tiles.dart';

const _artwork = {
  'gas-y-calefaccion': 'gas',
  'mudanzas-y-fletes': 'mudanzas',
  'clases-particulares': 'clases',
  'reparacion-tecnica-a-domicilio': 'reparacion',
  'aire-acondicionado': 'aire',
  'camaras-y-seguridad': 'camaras',
  'mecanica-a-domicilio': 'mecanica',
};

Future<List<SampleCategory>> loadCatalog(Dio api) async {
  final response = await api.get<List<dynamic>>('/catalog/categories');
  return response.data!.map((entry) {
    final row = entry as Map<String, dynamic>;
    final slug = row['slug'] as String;
    final art = sampleCategories
        .where((item) => item.slug == (_artwork[slug] ?? slug))
        .firstOrNull;
    return SampleCategory(
      row['name'] as String,
      art?.slug ?? '',
      art?.tint ?? const Color(0xffdff1fb),
      art?.searchTerms ?? '',
      id: row['id'] as String,
    );
  }).toList();
}
