// server.ts
import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

// src/lib/seedData.ts
var DEFAULT_KAJIAN_LIST = [
  {
    "id": "7ov66uwmuqutbc7",
    "title": "Lajnah Ilmiah",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "all_weeks",
    "weeks": [
      1,
      2,
      3,
      4,
      5
    ],
    "day_of_week": 1,
    "time_start": "18:00",
    "time_end": "20:45",
    "location": "Kantor TU Masjid Jami",
    "materi": ".",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": false,
    "notes_history": [],
    "created_at": "2026-10-02T11:02:38.145263+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "51lhe8fmuqvr1hj",
    "title": "Tafsir Juz Amma",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_weeks",
    "weeks": [
      1
    ],
    "day_of_week": 2,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid At-Taqwa",
    "materi": "Al-Quran",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "ey8gzn0muwqhl6l",
        "date": "2026-10-06",
        "filled_at": "2026-10-06T13:48:08.445Z",
        "ringkasan": "Tafsir surat Al lail ayat 13",
        "action_items": [],
        "materi_dibahas": "Al-Quran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:28:57.118323+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "25ntyd5muqvsjlj",
    "title": "Sifat Shalat Nabi",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_weeks",
    "weeks": [
      3
    ],
    "day_of_week": 2,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid Ar-rasyid ",
    "materi": "Kitab Sifat shalat Nabi",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "31u1uu9mvgp5z2l",
        "date": "2026-10-20",
        "filled_at": "2026-10-20T13:06:30.477Z",
        "ringkasan": "9. Alfatihah sebagai rukun dan keutamaan",
        "action_items": [],
        "materi_dibahas": "Halaman 105",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:30:04.253185+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "lshknupmuquzskh",
    "title": "Tafsir Alquran",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "all_weeks",
    "weeks": [
      1,
      2,
      3,
      4,
      5
    ],
    "day_of_week": 2,
    "time_start": "17:30",
    "time_end": "19:45",
    "location": "Masjid Fathurrahman ",
    "materi": "Tafsir Al Quran",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "lzeq4dsmvgl9l6y",
        "date": "2026-10-20",
        "filled_at": "2026-10-20T11:17:20.651Z",
        "ringkasan": "Hikmah dibalik perang Uhud #3",
        "action_items": [],
        "materi_dibahas": "Tafsir Ali Imran 173 - 180",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "2pt616umv6mp5hj",
        "date": "2026-10-13",
        "filled_at": "2026-10-13T11:59:44.647Z",
        "ringkasan": "Hikmah dibalik peristiwa perang uhud \nAli Imran 169-173",
        "action_items": [],
        "materi_dibahas": "Alquran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "i7x57ydmuwmozu8",
        "date": "2026-10-06",
        "filled_at": "2026-10-06T12:01:55.568Z",
        "ringkasan": "Tafsir Ali Imran 163-168 (hikmah peristiwa perang Uhud)",
        "action_items": [],
        "materi_dibahas": "Alquran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "khrwom0muucv79b",
        "date": "2026-09-29",
        "filled_at": "2026-10-04T21:51:16.607Z",
        "ringkasan": "Tafsir Surat Ali Imran ayat 157-160 (belajar dari peristiwa perang uhud",
        "action_items": [],
        "materi_dibahas": "Alquran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:07:40.86016+00:00",
    "time_session": "Ba'da Maghrib",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "ybsizsnmuqvusd0",
    "title": "Ta'shil Ilmi",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "all_weeks",
    "weeks": [
      1,
      2,
      3,
      4,
      5
    ],
    "day_of_week": 3,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid Jami' Hubbul Khoir ",
    "materi": "Panduan Muslim",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "60j9gmxmvulp3if",
        "date": "2026-10-28",
        "filled_at": "2026-10-30T06:38:10.695Z",
        "ringkasan": 'Pembahsan Syair Imam Syafii : "Merantau"',
        "materi_dibahas": "Isi Ringkasan & Catatan Kajian: Ta'shil Ilmi (Wajib 21:00)",
        "catatan_penting": "Diselesaikan secara susulan",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "j7vjzsdmv9ep72s",
        "date": "2026-10-14",
        "filled_at": "2026-10-15T10:39:08.308Z",
        "ringkasan": "Sejarah Indonesia",
        "action_items": [],
        "materi_dibahas": "Panduan Muslim",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "2r9omyjmuy44279",
        "date": "2026-10-07",
        "filled_at": "2026-10-07T12:57:18.117Z",
        "ringkasan": "Bab 3 - Adab dan Akhlaq",
        "action_items": [],
        "materi_dibahas": "Panduan Muslim",
        "catatan_penting": "Kamar Mandi Lantai 2 tidak ada kuncinya",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:31:51.529759+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "y1ff3cvmuqvz16g",
    "title": "Hadist Arbain An-Nawawi",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_weeks",
    "weeks": [
      4
    ],
    "day_of_week": 4,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid Al-Ikhlas",
    "materi": "Hadist Arbain An-Nawawi ",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "7or44pfmvjk2xw5",
        "date": "2026-10-22",
        "filled_at": "2026-10-22T13:07:29.429Z",
        "ringkasan": "Haramnya membunuh darah seorang muslim dalam 3 hal",
        "action_items": [],
        "materi_dibahas": "Hadist Arbain An-Nawawi 14",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "a14mmtzmvitkkbf",
        "date": "2026-09-24",
        "filled_at": "2026-10-22T00:45:22.011Z",
        "ringkasan": "Mencintai kebaikan untuk orang lain",
        "action_items": [],
        "materi_dibahas": "Hadist Arbain An-Nawawi 13",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:35:07.549513+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "8vsjfu2muqvx9w4",
    "title": "Tafsir Surat Surat Pendek & Sifat Shalat Nabi",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_weeks",
    "weeks": [
      1,
      3
    ],
    "day_of_week": 4,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid Hubbul Khoir Juron",
    "materi": "Alquran",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "3ly88zsmv9e2qkf",
        "date": "2026-10-01",
        "filled_at": "2026-10-15T10:21:40.479Z",
        "ringkasan": "Al Kahfi 38",
        "action_items": [],
        "materi_dibahas": "Alquran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:33:42.76392+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "e7bzop3muqw0nsm",
    "title": "Riyadhush Shalihin",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_weeks",
    "weeks": [
      2
    ],
    "day_of_week": 5,
    "time_start": "17:30",
    "time_end": "19:00",
    "location": "Masjid Bani Umar",
    "materi": "Kitab Riyadhush Shalihin ",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "3fcosncmv1jqwc4",
        "date": "2026-10-09",
        "filled_at": "2026-10-09T22:38:16.372Z",
        "ringkasan": "Pembahasan bab 7 yakin dan tawakkal, besok bab 8",
        "action_items": [],
        "materi_dibahas": "Kitab Riyadhush Shalihin ",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "uc9t1zxmv09rup5",
        "date": "2026-09-11",
        "filled_at": "2026-10-09T01:11:18.569Z",
        "ringkasan": "Bab ke 7 Yakin dan Tawakkal, dalil ke 77",
        "action_items": [],
        "materi_dibahas": "Kitab Riyadhush Shalihin ",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:36:30.906314+00:00",
    "time_session": "Ba'da Maghrib",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "agbsvaumuri2n42",
    "title": "Tafsir Surat Surat Pendek (PCM)",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "specific_dates",
    "weeks": [
      2
    ],
    "day_of_week": 5,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Masjid Saba' binti Muthib",
    "materi": "Alquran",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "a9m7wzxmuri4foh",
        "date": "2026-09-11",
        "filled_at": "2026-10-02T21:55:06.977Z",
        "ringkasan": "Tafsir surat alkautsar",
        "action_items": [],
        "materi_dibahas": "Alquran",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T21:53:45.176883+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_date": "",
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "4ibm09vmvarwe1t",
    "title": "Ngaji Kitab Tauhid Gampang Lan Gamblang",
    "mudir_name": "Ust Dr. Abu Zakariya Sutrisno",
    "pattern_type": "specific_dates",
    "weeks": [
      1,
      2,
      3,
      4,
      5
    ],
    "day_of_week": 6,
    "time_start": "19:30",
    "time_end": "21:00",
    "location": "Balai Rakyat Dongeng",
    "materi": "Kitabut Tauhid",
    "kitab_rujukan": "Kitabut Tauhid",
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "pzmqg9hmvcfv9x3",
        "date": "2026-10-17",
        "filled_at": "2026-10-17T13:35:10.071Z",
        "ringkasan": "Bab 46 - menggunakan Qadhi Al qudhat\nBab 47 - menghormati nama\xB2 Allah\nBab 48 - bergurau dengan menyebut Allah, ayat, dan rasulnya",
        "action_items": [],
        "materi_dibahas": "Kitabut Tauhid",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-16T09:36:26.051655+00:00",
    "time_session": "Ba'da Isya",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  },
  {
    "id": "b82bz19muqw2xxt",
    "title": "Tafsir Al-Quran",
    "mudir_name": "Ust Abu Zakariya Sutrisno",
    "pattern_type": "all_weeks",
    "weeks": [
      1,
      2,
      3,
      4,
      5
    ],
    "day_of_week": 6,
    "time_start": "04:30",
    "time_end": "06:00",
    "location": "Masjid Alfatihah",
    "materi": "Al-Quran ",
    "kitab_rujukan": null,
    "wajib_isi_jam_21": true,
    "notes_history": [
      {
        "id": "kz2ri0omvly6uek",
        "date": "2026-10-24",
        "filled_at": "2026-10-24T05:17:58.508Z",
        "ringkasan": "Balasan untuk mereka yg berjihad di jalan allah",
        "action_items": [],
        "materi_dibahas": "Surat Muhammad 6-11",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "d6a5sirmvbph4ve",
        "date": "2026-10-17",
        "filled_at": "2026-10-17T01:16:20.330Z",
        "ringkasan": "Tafsir Surah Muhammad : 1 - 5 (Peperangan)",
        "action_items": [],
        "materi_dibahas": "Al-Quran ",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "uihb8tlmv1jreno",
        "date": "2026-10-10",
        "filled_at": "2026-10-09T22:38:40.116Z",
        "ringkasan": "Pembahasan surat Al fath",
        "action_items": [],
        "materi_dibahas": "Al-Quran ",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      },
      {
        "id": "k6i54anmuroum4m",
        "date": "2026-10-03",
        "filled_at": "2026-10-03T01:03:26.086Z",
        "ringkasan": "Al Fatah 26-28",
        "action_items": [],
        "materi_dibahas": "Al-Quran ",
        "catatan_penting": "",
        "presensi_kehadiran": "hadir"
      }
    ],
    "created_at": "2026-10-02T11:38:06.755998+00:00",
    "time_session": "Ba'da Subuh",
    "is_flexible_time": false,
    "specific_dates": [],
    "active_today": false
  }
];
var DEFAULT_PELAJARAN_LIST = [
  {
    "id": "55q84f6mutqelxp",
    "mata_pelajaran": "Kajian Ahad Pagi",
    "asatidz": "Undefined",
    "ruang_kelas": "Masjid Jami Hubbul Khoir",
    "hari": 0,
    "jam_mulai": "07:00",
    "jam_selesai": "08:00",
    "kategori": "Diniyyah",
    "keterangan": null,
    "created_at": "2026-10-04T11:22:31.557397+00:00"
  },
  {
    "id": "lxdlwsxmusi16qw",
    "mata_pelajaran": "Programming",
    "asatidz": "Ust Faruq",
    "ruang_kelas": "Kelas Madinah",
    "hari": 1,
    "jam_mulai": "07:30",
    "jam_selesai": "10:10",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-03T14:40:22.193828+00:00"
  },
  {
    "id": "pu87om7musi2hcs",
    "mata_pelajaran": "Istirahat",
    "asatidz": "Ada MBG",
    "ruang_kelas": ".",
    "hari": 1,
    "jam_mulai": "10:10",
    "jam_selesai": "10:40",
    "kategori": "Umum",
    "keterangan": null,
    "created_at": "2026-10-03T14:41:22.488031+00:00"
  },
  {
    "id": "9u9kfmgmusi3u85",
    "mata_pelajaran": "Programming",
    "asatidz": "Ust Faruq",
    "ruang_kelas": "Kelas Madinah",
    "hari": 1,
    "jam_mulai": "10:40",
    "jam_selesai": "11:30",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-03T14:42:25.764617+00:00"
  },
  {
    "id": "k5fg37emut29edf",
    "mata_pelajaran": "Tajwid dan Tahsin",
    "asatidz": "Ustadz Oemar",
    "ruang_kelas": "Kelas Madinah",
    "hari": 2,
    "jam_mulai": "07:30",
    "jam_selesai": "08:50",
    "kategori": "Bahasa Arab",
    "keterangan": null,
    "created_at": "2026-10-04T00:06:38.418196+00:00"
  },
  {
    "id": "i6djhnqmut2an6s",
    "mata_pelajaran": "Design",
    "asatidz": "Mas Malik",
    "ruang_kelas": "Kelas Madinah",
    "hari": 2,
    "jam_mulai": "08:50",
    "jam_selesai": "10:10",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T00:07:36.706509+00:00"
  },
  {
    "id": "8pmn8hdmut2d3fi",
    "mata_pelajaran": "Design",
    "asatidz": "Mas Malik",
    "ruang_kelas": "Kelas Madinah",
    "hari": 2,
    "jam_mulai": "10:40",
    "jam_selesai": "11:30",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T00:09:30.908019+00:00"
  },
  {
    "id": "d400cdbmut2c7j1",
    "mata_pelajaran": "Istirahat",
    "asatidz": "ADA MBG",
    "ruang_kelas": ".",
    "hari": 2,
    "jam_mulai": "10:10",
    "jam_selesai": "10:40",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T00:08:49.61288+00:00"
  },
  {
    "id": "syvk4qgmut2gffq",
    "mata_pelajaran": "Qawaidhul fiqh",
    "asatidz": "Ust Salman",
    "ruang_kelas": "Kelas Madinah",
    "hari": 3,
    "jam_mulai": "08:50",
    "jam_selesai": "10:10",
    "kategori": "Diniyyah",
    "keterangan": null,
    "created_at": "2026-10-04T00:12:06.914826+00:00"
  },
  {
    "id": "k3q6h8umut2fd1x",
    "mata_pelajaran": "HK Next",
    "asatidz": "Ust Prasetyo / Ust Fauzan",
    "ruang_kelas": "Kelas Madinah",
    "hari": 3,
    "jam_mulai": "07:30",
    "jam_selesai": "08:50",
    "kategori": "Umum",
    "keterangan": null,
    "created_at": "2026-10-04T00:11:16.634047+00:00"
  },
  {
    "id": "o5th5wvmut2jro9",
    "mata_pelajaran": "Fiqh",
    "asatidz": "Ust Fauzan",
    "ruang_kelas": "Kelas Madinah",
    "hari": 4,
    "jam_mulai": "10:40",
    "jam_selesai": "11:30",
    "kategori": "Diniyyah",
    "keterangan": null,
    "created_at": "2026-10-04T00:14:42.571836+00:00"
  },
  {
    "id": "tpf7m2cmut2e329",
    "mata_pelajaran": "Aqidah",
    "asatidz": "Ust Ziyad",
    "ruang_kelas": "Kelas Madinah",
    "hari": 4,
    "jam_mulai": "07:30",
    "jam_selesai": "08:50",
    "kategori": "Diniyyah",
    "keterangan": null,
    "created_at": "2026-10-04T00:10:17.15882+00:00"
  },
  {
    "id": "8j3roktmut2i77p",
    "mata_pelajaran": "Istirahat",
    "asatidz": "ADA MBG",
    "ruang_kelas": ".",
    "hari": 4,
    "jam_mulai": "10:10",
    "jam_selesai": "10:40",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T00:13:28.972028+00:00"
  },
  {
    "id": "6t7owrymut2h8x4",
    "mata_pelajaran": "Ushul Hadist",
    "asatidz": "Ust Salman Hibaturrahman",
    "ruang_kelas": "Kelas Madinah",
    "hari": 4,
    "jam_mulai": "08:50",
    "jam_selesai": "10:10",
    "kategori": "Diniyyah",
    "keterangan": null,
    "created_at": "2026-10-04T00:12:44.998949+00:00"
  },
  {
    "id": "nafk79qmusd56sr",
    "mata_pelajaran": "Nahwu Saraf",
    "asatidz": "Ust Fikar",
    "ruang_kelas": "Kelas Madinah",
    "hari": 5,
    "jam_mulai": "09:45",
    "jam_selesai": "11:00",
    "kategori": "Bahasa Arab",
    "keterangan": null,
    "created_at": "2026-10-03T12:23:32.156087+00:00"
  },
  {
    "id": "1cnhoojmutnszmw",
    "mata_pelajaran": "Design",
    "asatidz": "Mas Malik",
    "ruang_kelas": "Kelas Madinah",
    "hari": 6,
    "jam_mulai": "10:40",
    "jam_selesai": "11:30",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T10:09:43.219817+00:00"
  },
  {
    "id": "fb2kvx3mutns6gm",
    "mata_pelajaran": "Istirahat",
    "asatidz": "TIDAK ADA MBG",
    "ruang_kelas": ".",
    "hari": 6,
    "jam_mulai": "10:10",
    "jam_selesai": "10:40",
    "kategori": "Umum",
    "keterangan": null,
    "created_at": "2026-10-04T10:09:05.426756+00:00"
  },
  {
    "id": "uytkfsdmutnpl80",
    "mata_pelajaran": "Design",
    "asatidz": "Mas Malik",
    "ruang_kelas": "Kelas Madinah",
    "hari": 6,
    "jam_mulai": "07:30",
    "jam_selesai": "08:50",
    "kategori": "Lainnya",
    "keterangan": null,
    "created_at": "2026-10-04T10:07:04.699016+00:00"
  },
  {
    "id": "jyso4a1mutnqvfd",
    "mata_pelajaran": "Bahasa Inggris",
    "asatidz": "Ust Riski Bagus",
    "ruang_kelas": "Kelas Madinah",
    "hari": 6,
    "jam_mulai": "08:50",
    "jam_selesai": "10:10",
    "kategori": "Umum",
    "keterangan": null,
    "created_at": "2026-10-04T10:08:04.426995+00:00"
  }
];

// server.ts
import { createClient } from "@supabase/supabase-js";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
var DEFAULT_SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "https://mgacfztvtnbhutniqvai.supabase.co";
var DEFAULT_SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1nYWNmenR2dG5iaHV0bmlxdmFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5Mjc4NDQsImV4cCI6MjEwNjUwMzg0NH0.18UOFfaPubigV6w4lywFad2O2TdutVl08abr46_7pYs";
var supabaseServerClient = null;
if (DEFAULT_SUPABASE_URL && DEFAULT_SUPABASE_ANON_KEY) {
  try {
    supabaseServerClient = createClient(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY);
  } catch (e) {
    console.error("Failed to initialize Supabase server client:", e);
  }
}
var DATA_DIR = process.env.DATA_DIR || path.join("/tmp", "data");
var STATE_FILE_PATH = path.join(DATA_DIR, "server_wa_state.json");
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (e) {
    console.warn("Could not create data dir:", e);
  }
}
var DEFAULT_FONNTE_TOKEN = process.env.FONNTE_API_KEY || "EV1vietWqNJdn7BbTxtp";
var DEFAULT_RECIPIENT_PHONE = "6282247134797";
var DEFAULT_TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "8827713176:AAEFllzqATttvaJmjacH4HhXlypwwPQ-hiY";
var DEFAULT_TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "1368186385";
var defaultServerState = {
  profile: {
    name: "",
    title_salutation: "Abdul Hafizh Kustiawan",
    role: "Pengajar / Asatidz",
    institution: "",
    phone: DEFAULT_RECIPIENT_PHONE
  },
  tasks: [],
  kajian: DEFAULT_KAJIAN_LIST,
  pelajaran: DEFAULT_PELAJARAN_LIST,
  goals: [],
  transactions: [],
  debts: [],
  pockets: [],
  mobileCards: [],
  khutbah: [],
  gatewayConfig: {
    enabled: true,
    provider: "fonnte",
    apiKey: DEFAULT_FONNTE_TOKEN,
    apiUrl: "https://api.fonnte.com/send",
    recipientPhone: DEFAULT_RECIPIENT_PHONE,
    autoSend0330: true,
    autoSend0530: true,
    autoSend2100: true
  },
  telegramConfig: {
    enabled: true,
    botToken: DEFAULT_TELEGRAM_TOKEN,
    chatId: DEFAULT_TELEGRAM_CHAT_ID,
    botUsername: "erson_commandcenter_bot",
    webhookUrl: "https://ais-dev-h63tkkrwsqbjmurtvrxhzc-292144199624.asia-southeast1.run.app/api/telegram/webhook",
    webhookActive: true,
    allowAllUsers: false,
    autoSendBriefing: true,
    autoSendKajian: true
  },
  dispatchLogs: [],
  telegramLogs: [],
  mobileSmsLogs: [],
  lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString(),
  alertedKajianIds: {}
};
var inMemoryState = { ...defaultServerState };
try {
  if (fs.existsSync(STATE_FILE_PATH)) {
    const raw = fs.readFileSync(STATE_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    inMemoryState = {
      ...defaultServerState,
      ...parsed,
      kajian: Array.isArray(parsed.kajian) && parsed.kajian.length > 0 ? parsed.kajian : DEFAULT_KAJIAN_LIST,
      pelajaran: Array.isArray(parsed.pelajaran) && parsed.pelajaran.length > 0 ? parsed.pelajaran : DEFAULT_PELAJARAN_LIST,
      gatewayConfig: {
        ...defaultServerState.gatewayConfig,
        ...parsed.gatewayConfig || {},
        apiKey: parsed.gatewayConfig?.apiKey?.trim() || DEFAULT_FONNTE_TOKEN,
        recipientPhone: parsed.gatewayConfig?.recipientPhone?.trim() || DEFAULT_RECIPIENT_PHONE
      },
      telegramConfig: {
        ...defaultServerState.telegramConfig,
        ...parsed.telegramConfig || {},
        botToken: parsed.telegramConfig?.botToken?.trim() || DEFAULT_TELEGRAM_TOKEN,
        chatId: parsed.telegramConfig?.chatId?.trim() || DEFAULT_TELEGRAM_CHAT_ID
      },
      dispatchLogs: Array.isArray(parsed.dispatchLogs) ? parsed.dispatchLogs : [],
      telegramLogs: Array.isArray(parsed.telegramLogs) ? parsed.telegramLogs : [],
      mobileSmsLogs: Array.isArray(parsed.mobileSmsLogs) ? parsed.mobileSmsLogs : []
    };
  }
} catch (e) {
  console.warn("Could not load server state file, using default in-memory state:", e);
}
function persistServerState() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(inMemoryState, null, 2), "utf-8");
  } catch (e) {
    console.warn("Failed to persist server state to disk:", e);
  }
}
function getJakartaTimeInfo(targetDate = /* @__PURE__ */ new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
  const parts = formatter.formatToParts(targetDate);
  const partMap = {};
  parts.forEach((p) => {
    partMap[p.type] = p.value;
  });
  const year = partMap.year || "2026";
  const month = partMap.month || "10";
  const day = partMap.day || "03";
  const hour = parseInt(partMap.hour || "0", 10);
  const minute = parseInt(partMap.minute || "0", 10);
  const second = parseInt(partMap.second || "0", 10);
  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${partMap.hour}:${partMap.minute}`;
  const d = new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10)));
  const dayOfWeek = d.getUTCDay();
  const dayOfMonth = parseInt(day, 10);
  const weekOfMonth = Math.min(5, Math.max(1, Math.ceil(dayOfMonth / 7)));
  const dayNames = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember"
  ];
  const hijriMonths = [
    "Muharram",
    "Shafar",
    "Rabiul Awal",
    "Rabiul Akhir",
    "Jumadil Awal",
    "Jumadil Akhir",
    "Rajab",
    "Sya'ban",
    "Ramadhan",
    "Syawal",
    "Dzulqa'dah",
    "Dzulhijjah"
  ];
  const formattedIndoDate = `${dayNames[dayOfWeek]}, ${dayOfMonth} ${monthNames[parseInt(month, 10) - 1]} ${year}`;
  let formattedHijriDate = "";
  try {
    const hijriFormatter = new Intl.DateTimeFormat("en-TN-u-ca-islamic-umalqura-nu-latn", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "numeric",
      year: "numeric"
    });
    const hParts = hijriFormatter.formatToParts(targetDate);
    const hDay = parseInt(hParts.find((p) => p.type === "day")?.value || "1", 10);
    const hMonth = parseInt(hParts.find((p) => p.type === "month")?.value || "1", 10);
    const hYear = parseInt(hParts.find((p) => p.type === "year")?.value || "1448", 10);
    if (!isNaN(hDay) && !isNaN(hMonth) && !isNaN(hYear) && hMonth >= 1 && hMonth <= 12) {
      formattedHijriDate = `${hDay} ${hijriMonths[hMonth - 1]} ${hYear} H`;
    }
  } catch {
  }
  if (!formattedHijriDate) {
    const jd = Math.floor(d.getTime() / 864e5) + 2440588;
    const l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;
    const j = Math.floor((10985 - l2) / 5316) * Math.floor(50 * l2 / 17719) + Math.floor(l2 / 5670) * Math.floor(43 * l2 / 15238);
    const l3 = l2 - Math.floor((30 - j) / 15) * Math.floor(17719 * j / 50) - Math.floor(j / 16) * Math.floor(15238 * j / 43) + 29;
    const hMonth = Math.min(12, Math.max(1, Math.floor(24 * l3 / 709)));
    const hDay = Math.max(1, l3 - Math.floor(709 * hMonth / 24));
    const hYear = 30 * n + j - 30;
    formattedHijriDate = `${hDay} ${hijriMonths[hMonth - 1]} ${hYear} H`;
  }
  return {
    dateStr,
    timeStr,
    hour,
    minute,
    second,
    dayOfWeek,
    dayOfMonth,
    weekOfMonth,
    dayName: dayNames[dayOfWeek],
    formattedIndoDate,
    formattedHijriDate
  };
}
function formatWhatsAppPhoneNumber(phone) {
  const str = String(phone || "").trim();
  if (!str) return "";
  if (str.includes("@g.us") || str.includes("@c.us") || str.includes("-") && str.length > 10) {
    return str;
  }
  let cleaned = str.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  } else if (cleaned.startsWith("+62")) {
    cleaned = cleaned.slice(1);
  } else if (!cleaned.startsWith("62") && cleaned.length > 5) {
    cleaned = "62" + cleaned;
  }
  return cleaned;
}
function isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth) {
  if (!k) return false;
  if (k.pattern_type === "specific_dates") {
    if (k.specific_date && k.specific_date === dateStr) return true;
    if (Array.isArray(k.specific_dates) && k.specific_dates.includes(dateStr)) return true;
    return false;
  }
  if (k.pattern_type === "flexible_irregular") {
    if (k.specific_date && k.specific_date === dateStr) return true;
    if (Array.isArray(k.specific_dates) && k.specific_dates.includes(dateStr)) return true;
    if (k.active_today && dateStr === getJakartaTimeInfo().dateStr) return true;
    return false;
  }
  if (k.pattern_type === "all_weeks") {
    return Number(k.day_of_week) === Number(dayOfWeek);
  }
  if (k.pattern_type === "specific_weeks") {
    const weeksArr = Array.isArray(k.weeks) ? k.weeks.map(Number) : [];
    return Number(k.day_of_week) === Number(dayOfWeek) && weeksArr.includes(Number(weekOfMonth));
  }
  return false;
}
function buildServer0330KajianReminderMessage(data) {
  const { allKajian, wibTime } = data;
  const { dateStr, dayOfWeek, weekOfMonth, dayName } = wibTime;
  const todayKajian = (allKajian || []).filter(
    (k) => isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );
  let msg = `Bismillah,
Kegitan hari ini (${dayName} Ke - ${weekOfMonth})
`;
  if (todayKajian.length === 0) {
    msg += `- (Tidak ada agenda kajian mudir terjadwal untuk hari ini)`;
    return msg;
  }
  const lines = todayKajian.map((k) => {
    const loc = k.location && String(k.location).trim() ? String(k.location).trim() : "Masjid";
    let timeLabel = "";
    if (k.time_session && String(k.time_session).trim()) {
      timeLabel = String(k.time_session).trim();
    } else if (k.time_start && k.time_end) {
      timeLabel = `${k.time_start} - ${k.time_end} WIB`;
    } else if (k.time_start) {
      timeLabel = `${k.time_start} WIB`;
    } else {
      timeLabel = "Waktu Fleksibel";
    }
    let lastSummary = "";
    if (k.notes_history && Array.isArray(k.notes_history) && k.notes_history.length > 0) {
      const priorNotes = [...k.notes_history].filter((n) => !n.date || n.date < dateStr).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      const lastNote = priorNotes[0] || k.notes_history[0];
      if (lastNote) {
        const parts = [];
        if (lastNote.materi_dibahas && String(lastNote.materi_dibahas).trim()) {
          parts.push(String(lastNote.materi_dibahas).trim());
        }
        if (lastNote.ringkasan && String(lastNote.ringkasan).trim()) {
          parts.push(String(lastNote.ringkasan).trim());
        }
        if (parts.length > 0) {
          lastSummary = parts.join(" - ");
        } else if (lastNote.catatan_penting && String(lastNote.catatan_penting).trim()) {
          lastSummary = String(lastNote.catatan_penting).trim();
        }
      }
    }
    const terakhirLabel = lastSummary ? `(terakhir: ${lastSummary} )` : `(terakhir: )`;
    return `- ${loc}, ${timeLabel} ${terakhirLabel}`;
  });
  msg += lines.join("\n");
  return msg;
}
function buildServerTodayLastWeekNotes(todayKajian, todayStr) {
  if (!todayKajian || todayKajian.length === 0) {
    return null;
  }
  const notesEntries = [];
  todayKajian.forEach((k) => {
    if (!k.notes_history || !Array.isArray(k.notes_history) || k.notes_history.length === 0) return;
    const priorNotes = [...k.notes_history].filter((n) => n.date && n.date < todayStr).sort((a, b) => b.date > a.date ? 1 : -1);
    if (priorNotes.length === 0) return;
    const lastNote = priorNotes[0];
    const hasContent = Boolean(
      lastNote.materi_dibahas && lastNote.materi_dibahas.trim() || lastNote.ringkasan && lastNote.ringkasan.trim() || lastNote.catatan_penting && lastNote.catatan_penting.trim()
    );
    if (lastNote && hasContent) {
      let text = `\u2022 *${k.title}* (_${k.mudir_name}_) - Sesi Lalu (${lastNote.date}):
`;
      if (lastNote.materi_dibahas && lastNote.materi_dibahas.trim()) {
        text += `   - Pembahasan Lalu: _${lastNote.materi_dibahas.trim()}_
`;
      }
      if (lastNote.ringkasan && lastNote.ringkasan.trim()) {
        text += `   - Ringkasan Tausiyah: "${lastNote.ringkasan.trim()}"
`;
      }
      if (lastNote.catatan_penting && lastNote.catatan_penting.trim()) {
        text += `   - Poin Penting: ${lastNote.catatan_penting.trim()}`;
      }
      notesEntries.push(text.trimEnd());
    }
  });
  if (notesEntries.length === 0) {
    return null;
  }
  return notesEntries.join("\n\n");
}
function generateServerWhatsAppBriefing(data) {
  const { profile, tasks, allKajian, allPelajaran, goals, wibTime } = data;
  const { dateStr, dayOfWeek, weekOfMonth, formattedIndoDate } = wibTime;
  const titleSalutation = profile.title_salutation || "Ustadz";
  const name = profile.name || "";
  const institution = profile.institution || "";
  const role = profile.role || "Pengajar";
  const todayKajian = (allKajian || []).filter(
    (k) => isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );
  const hasKajianToday = todayKajian.length > 0;
  const todayPelajaran = (allPelajaran || []).filter((p) => Number(p.hari) === Number(dayOfWeek));
  const todayPendingTasks = (tasks || []).filter((t) => {
    if (t.completed) return false;
    return t.due_date === dateStr || Boolean(t.due_date && t.due_date < dateStr) || !t.due_date && t.is_daily_routine;
  });
  const lastWeekNotes = hasKajianToday ? buildServerTodayLastWeekNotes(todayKajian, dateStr) : null;
  let sectionNum = 1;
  let msg = `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `*COMMAND CENTER EKSEKUTIF*
`;
  msg += `*BRIEFING HARIAN SUBUH 04:00 WIB*
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  msg += `\u{1F4C5} *Hari/Tanggal:* ${formattedIndoDate}
`;
  msg += `\u{1F319} *Penanggalan Hijriah:* ${wibTime.formattedHijriDate}

`;
  msg += `\u{1F54C} *${sectionNum++}. AGENDA KAJIAN MUDIR HARI INI:*
`;
  if (hasKajianToday) {
    todayKajian.forEach((k, idx) => {
      msg += `${idx + 1}. *[${k.time_start} - ${k.time_end} WIB]* ${k.title}
`;
      msg += `   \u2022 Pemateri: _${k.mudir_name}_
`;
      msg += `   \u2022 Lokasi: ${k.location}
`;
      msg += `   \u2022 Materi: ${k.materi}
`;
      if (k.wajib_isi_jam_21) {
        msg += `   \u26A0\uFE0F _*Wajib Mengisi Catatan Tausiyah Pukul 21:00 WIB*_
`;
      }
    });
  } else {
    msg += `\u2022 _Tidak ada agenda kajian mudir terjadwal untuk hari ini._
`;
  }
  msg += `
`;
  if (lastWeekNotes) {
    msg += `\u{1F4DA} *${sectionNum++}. CATATAN KAJIAN MINGGU LALU (Lanjutan Materi):*
`;
    msg += `${lastWeekNotes}

`;
  }
  msg += `\u{1F393} *${sectionNum++}. JADWAL PELAJARAN & HALAQAH SANTRI:*
`;
  if (todayPelajaran.length > 0) {
    todayPelajaran.forEach((p, idx) => {
      msg += `${idx + 1}. *[${p.jam_mulai} - ${p.jam_selesai} WIB]* ${p.mata_pelajaran}
`;
      msg += `   \u2022 Pengajar: ${p.asatidz} | Ruang: ${p.ruang_kelas} (${p.kategori})
`;
    });
  } else {
    msg += `\u2022 _Tidak ada jadwal KBM/halaqah khusus hari ini._
`;
  }
  msg += `
`;
  msg += `\u{1F4CB} *${sectionNum++}. TUGAS & PRIORITAS HARI INI (${todayPendingTasks.length} Pending):*
`;
  if (todayPendingTasks.length > 0) {
    todayPendingTasks.forEach((t, idx) => {
      const pBadge = t.priority === "urgent" || t.priority === "high" ? "\u{1F534} [HIGH]" : t.priority === "medium" ? "\u{1F7E1} [MED]" : "\u{1F7E2} [LOW]";
      const isOverdue = Boolean(t.due_date && t.due_date < dateStr);
      const overdueTag = isOverdue ? ` \u26A0\uFE0F _[Terlewat Deadline: ${t.due_date}]_` : "";
      const due = t.due_time ? ` (Tenggat: ${t.due_time} WIB)` : "";
      msg += `${idx + 1}. ${pBadge} *${t.title}*${due}${overdueTag}
`;
      if (t.description) msg += `   _${t.description}_
`;
    });
  } else {
    msg += `\u2022 \u2705 _Seluruh tugas hari ini telah rampung diselesaikan._
`;
  }
  msg += `
`;
  msg += `\u{1F3AF} *${sectionNum++}. TARGET CAPAIAN & DISIPLIN:*
`;
  if (goals && goals.length > 0) {
    goals.slice(0, 4).forEach((g) => {
      const pct = Math.min(100, Math.round(g.current_value / (g.target_value || 1) * 100));
      const check = g.completed ? "\u2705" : "\u23F3";
      msg += `\u2022 ${check} *${g.title}*: ${g.current_value}/${g.target_value} ${g.unit || ""} (${pct}%)
`;
    });
  } else {
    msg += `\u2022 _Target berkala aktif terpantau normal._
`;
  }
  msg += `
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `\u{1F4A1} _"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)_
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `_Diterbitkan otomatis pada pukul 04:00 WIB oleh Server Background Autonomous Daemon_`;
  return msg;
}
function appendServerDispatchLog(entry) {
  const newLog = {
    id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    ...entry
  };
  const current = Array.isArray(inMemoryState.dispatchLogs) ? inMemoryState.dispatchLogs : [];
  inMemoryState.dispatchLogs = [newLog, ...current].slice(0, 50);
  persistServerState();
}
async function executeServerWADispatch(options) {
  const { phone, message, config, category = "General" } = options;
  const cleanPhone = formatWhatsAppPhoneNumber(phone || DEFAULT_RECIPIENT_PHONE);
  if (!cleanPhone) {
    return { success: false, message: "Nomor telepon penerima tidak valid" };
  }
  const effectiveProvider = config.provider === "direct_wa" ? "fonnte" : config.provider || "fonnte";
  const effectiveApiKey = config.apiKey && config.apiKey.trim() ? config.apiKey.trim() : inMemoryState.gatewayConfig?.apiKey?.trim() || DEFAULT_FONNTE_TOKEN;
  if (!effectiveApiKey) {
    return {
      success: false,
      message: "API Key WhatsApp Gateway belum diisi. Silakan isi API Key Fonnte terlebih dahulu."
    };
  }
  let targetUrl = "";
  const headers = { "Content-Type": "application/json" };
  let payload = {};
  switch (effectiveProvider) {
    case "fonnte":
      targetUrl = config.apiUrl || "https://api.fonnte.com/send";
      headers["Authorization"] = effectiveApiKey;
      payload = { target: cleanPhone, message, countryCode: "62" };
      break;
    case "wablas":
      targetUrl = config.apiUrl || "https://phone.wablas.com/api/send-message";
      headers["Authorization"] = effectiveApiKey;
      payload = { phone: cleanPhone, message };
      break;
    case "starsender":
      targetUrl = config.apiUrl || "https://api.starsender.online/api/send";
      headers["apikey"] = effectiveApiKey;
      headers["Authorization"] = `Bearer ${effectiveApiKey}`;
      payload = { messageType: "text", to: cleanPhone, body: message };
      break;
    case "waha":
      targetUrl = config.apiUrl || "http://localhost:3000/api/sendText";
      headers["X-Api-Key"] = effectiveApiKey;
      payload = { chatId: `${cleanPhone}@c.us`, text: message, session: "default" };
      break;
    case "custom_webhook":
    default:
      targetUrl = config.apiUrl || "https://api.fonnte.com/send";
      if (effectiveApiKey) {
        headers["Authorization"] = effectiveApiKey.startsWith("Bearer ") ? effectiveApiKey : `Bearer ${effectiveApiKey}`;
      }
      payload = {
        phone: cleanPhone,
        target: cleanPhone,
        message,
        category,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      };
      break;
  }
  try {
    const fetchRes = await fetch(targetUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });
    const responseText = await fetchRes.text();
    let jsonRes;
    try {
      jsonRes = JSON.parse(responseText);
    } catch {
      jsonRes = { raw: responseText };
    }
    const isProviderLogicalFailure = effectiveProvider === "fonnte" && jsonRes && jsonRes.status === false || effectiveProvider === "wablas" && jsonRes && jsonRes.status === false;
    if (!fetchRes.ok || isProviderLogicalFailure) {
      const errReason = jsonRes?.reason || jsonRes?.message || `HTTP ${fetchRes.status}`;
      console.error(`[WA Gateway Error] (${effectiveProvider}):`, jsonRes);
      appendServerDispatchLog({
        recipient: cleanPhone,
        provider: effectiveProvider,
        category,
        status: "failed",
        messagePreview: message.slice(0, 120) + "...",
        apiResponse: JSON.stringify(jsonRes)
      });
      return {
        success: false,
        message: `Gateway gagal mengirim pesan: ${errReason}`,
        response: jsonRes
      };
    }
    appendServerDispatchLog({
      recipient: cleanPhone,
      provider: effectiveProvider,
      category,
      status: "success",
      messagePreview: message.slice(0, 120) + "...",
      apiResponse: JSON.stringify(jsonRes)
    });
    return {
      success: true,
      message: `Pesan berhasil dikirim via ${effectiveProvider.toUpperCase()} ke ${cleanPhone}`,
      response: jsonRes
    };
  } catch (err) {
    console.error("[WA Gateway Dispatch Network Error]:", err?.message);
    appendServerDispatchLog({
      recipient: cleanPhone,
      provider: effectiveProvider,
      category,
      status: "failed",
      messagePreview: message.slice(0, 120) + "...",
      apiResponse: err?.message || "Network error"
    });
    return {
      success: false,
      message: "Gagal terhubung ke server provider WhatsApp: " + err?.message
    };
  }
}
function pickLatestDate(...dates) {
  const valid = dates.filter((d) => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())));
  if (valid.length === 0) return void 0;
  return valid.sort().reverse()[0];
}
var inFlightBriefingDate = null;
var inFlight0330Date = null;
var inFlightKajian1hKeys = /* @__PURE__ */ new Set();
async function markKajian0330ReminderCompleted(dateStr) {
  inMemoryState.gatewayConfig.lastSent0330Date = dateStr;
  persistServerState();
  if (supabaseServerClient) {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await supabaseServerClient.from("notes").upsert([
        {
          id: `wa_kajian_0330_lock_${dateStr}`,
          title: `Status Pengiriman WA Pengingat 03:30 Kajian ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: "selesai",
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone
          }),
          category: "SystemConfig",
          tags: ["system", "wa_0330_lock", "selesai"],
          is_pinned: false,
          updated_at: nowIso
        },
        {
          id: "wa_gateway_global_config",
          title: "WhatsApp Gateway Global System Settings",
          content: JSON.stringify({
            ...inMemoryState.gatewayConfig,
            lastSent0330Date: dateStr
          }),
          category: "SystemConfig",
          tags: ["system", "whatsapp_gateway", "config"],
          is_pinned: false,
          updated_at: nowIso
        }
      ]);
    } catch (e) {
      console.warn("[WA 03:30 Lock Sync Notice]:", e);
    }
  }
}
async function markDailyBriefingCompleted(dateStr) {
  inMemoryState.gatewayConfig.lastSent0400Date = dateStr;
  inMemoryState.gatewayConfig.lastSent0530Date = dateStr;
  persistServerState();
  if (supabaseServerClient) {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await supabaseServerClient.from("notes").upsert([
        {
          id: `wa_briefing_lock_${dateStr}`,
          title: `Status Pengiriman WA Briefing ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: "selesai",
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone
          }),
          category: "SystemConfig",
          tags: ["system", "wa_briefing_lock", "selesai"],
          is_pinned: false,
          updated_at: nowIso
        },
        {
          id: "wa_gateway_global_config",
          title: "WhatsApp Gateway Global System Settings",
          content: JSON.stringify({
            ...inMemoryState.gatewayConfig,
            lastSent0400Date: dateStr,
            lastSent0530Date: dateStr
          }),
          category: "SystemConfig",
          tags: ["system", "whatsapp_gateway", "config"],
          is_pinned: false,
          updated_at: nowIso
        }
      ]);
    } catch (e) {
      console.warn("[WA Lock Sync Notice]:", e);
    }
  }
}
async function markKajian1hReminderCompleted(dateStr, kajianId) {
  if (!inMemoryState.alertedKajianIds[dateStr]) {
    inMemoryState.alertedKajianIds[dateStr] = [];
  }
  if (!inMemoryState.alertedKajianIds[dateStr].includes(kajianId)) {
    inMemoryState.alertedKajianIds[dateStr].push(kajianId);
  }
  const mergedToday = Array.from(/* @__PURE__ */ new Set([
    ...inMemoryState.alertedKajianIds[dateStr],
    ...inMemoryState.gatewayConfig.alertedKajian1hIds?.[dateStr] || []
  ]));
  inMemoryState.alertedKajianIds[dateStr] = mergedToday;
  inMemoryState.gatewayConfig.alertedKajian1hIds = {
    ...inMemoryState.gatewayConfig.alertedKajian1hIds || {},
    [dateStr]: mergedToday
  };
  persistServerState();
  if (supabaseServerClient) {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await supabaseServerClient.from("notes").upsert([
        {
          id: `wa_kajian_1h_lock_${dateStr}`,
          title: `Status Pengiriman WA Pengingat 1 Jam Kajian ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: "selesai",
            alertedIds: mergedToday,
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone
          }),
          category: "SystemConfig",
          tags: ["system", "wa_kajian_1h_lock", "selesai"],
          is_pinned: false,
          updated_at: nowIso
        },
        {
          id: "wa_gateway_global_config",
          title: "WhatsApp Gateway Global System Settings",
          content: JSON.stringify({
            ...inMemoryState.gatewayConfig,
            alertedKajian1hIds: inMemoryState.gatewayConfig.alertedKajian1hIds
          }),
          category: "SystemConfig",
          tags: ["system", "whatsapp_gateway", "config"],
          is_pinned: false,
          updated_at: nowIso
        }
      ]);
    } catch (e) {
      console.warn("[WA Kajian 1H Lock Sync Notice]:", e);
    }
  }
}
async function refreshServerStateFromSupabase() {
  if (!supabaseServerClient) return false;
  try {
    const currentWibDate = getJakartaTimeInfo().dateStr;
    const { data: notesData } = await supabaseServerClient.from("notes").select("id, content");
    if (notesData && notesData.length > 0) {
      const todayLockNote = notesData.find((n) => n.id === `wa_briefing_lock_${currentWibDate}`);
      const lockDate = todayLockNote ? currentWibDate : void 0;
      const today0330LockNote = notesData.find((n) => n.id === `wa_kajian_0330_lock_${currentWibDate}`);
      const lock0330Date = today0330LockNote ? currentWibDate : void 0;
      const todayKajian1hLockNote = notesData.find((n) => n.id === `wa_kajian_1h_lock_${currentWibDate}`);
      let cloudAlertedKajianToday = [];
      if (todayKajian1hLockNote && todayKajian1hLockNote.content) {
        try {
          const parsedLock = JSON.parse(todayKajian1hLockNote.content);
          if (Array.isArray(parsedLock.alertedIds)) {
            cloudAlertedKajianToday = parsedLock.alertedIds;
          }
        } catch {
        }
      }
      const waNote = notesData.find((n) => n.id === "wa_gateway_global_config");
      if (waNote && waNote.content) {
        try {
          const parsed = JSON.parse(waNote.content);
          const preservedApiKey = parsed.apiKey && String(parsed.apiKey).trim() ? String(parsed.apiKey).trim() : inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN;
          const preservedPhone = parsed.recipientPhone && String(parsed.recipientPhone).trim() ? formatWhatsAppPhoneNumber(String(parsed.recipientPhone).trim()) : inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE;
          const preservedLast0330 = pickLatestDate(
            lock0330Date,
            inMemoryState.gatewayConfig.lastSent0330Date,
            parsed.lastSent0330Date
          );
          const preservedLast0400 = pickLatestDate(
            lockDate,
            inMemoryState.gatewayConfig.lastSent0400Date,
            inMemoryState.gatewayConfig.lastSent0530Date,
            parsed.lastSent0400Date,
            parsed.lastSent0530Date
          );
          const preservedLast2100 = pickLatestDate(
            inMemoryState.gatewayConfig.lastSent2100Date,
            parsed.lastSent2100Date
          );
          const mergedTodayAlerted = Array.from(/* @__PURE__ */ new Set([
            ...inMemoryState.alertedKajianIds[currentWibDate] || [],
            ...inMemoryState.gatewayConfig.alertedKajian1hIds?.[currentWibDate] || [],
            ...parsed.alertedKajian1hIds?.[currentWibDate] || [],
            ...cloudAlertedKajianToday
          ]));
          inMemoryState.alertedKajianIds[currentWibDate] = mergedTodayAlerted;
          inMemoryState.gatewayConfig = {
            ...inMemoryState.gatewayConfig,
            ...parsed,
            apiKey: preservedApiKey,
            recipientPhone: preservedPhone,
            lastSent0330Date: preservedLast0330,
            lastSent0400Date: preservedLast0400,
            lastSent0530Date: preservedLast0400,
            lastSent2100Date: preservedLast2100,
            alertedKajian1hIds: {
              ...inMemoryState.gatewayConfig.alertedKajian1hIds || {},
              ...parsed.alertedKajian1hIds || {},
              [currentWibDate]: mergedTodayAlerted
            }
          };
        } catch {
        }
      } else {
        if (lockDate) {
          inMemoryState.gatewayConfig.lastSent0400Date = lockDate;
          inMemoryState.gatewayConfig.lastSent0530Date = lockDate;
        }
        if (cloudAlertedKajianToday.length > 0) {
          const mergedTodayAlerted = Array.from(/* @__PURE__ */ new Set([
            ...inMemoryState.alertedKajianIds[currentWibDate] || [],
            ...cloudAlertedKajianToday
          ]));
          inMemoryState.alertedKajianIds[currentWibDate] = mergedTodayAlerted;
          inMemoryState.gatewayConfig.alertedKajian1hIds = {
            ...inMemoryState.gatewayConfig.alertedKajian1hIds || {},
            [currentWibDate]: mergedTodayAlerted
          };
        }
      }
      const profileNote = notesData.find((n) => n.id === "app_profile_config");
      if (profileNote && profileNote.content) {
        try {
          const parsedProf = JSON.parse(profileNote.content);
          inMemoryState.profile = { ...inMemoryState.profile, ...parsedProf };
        } catch {
        }
      }
      const telegramNote = notesData.find((n) => n.id === "telegram_bot_global_config");
      if (telegramNote && telegramNote.content) {
        try {
          const parsedTg = JSON.parse(telegramNote.content);
          inMemoryState.telegramConfig = {
            ...inMemoryState.telegramConfig,
            ...parsedTg,
            botToken: parsedTg.botToken && String(parsedTg.botToken).trim() || inMemoryState.telegramConfig.botToken,
            chatId: parsedTg.chatId && String(parsedTg.chatId).trim() || inMemoryState.telegramConfig.chatId
          };
        } catch {
        }
      }
    }
    const { data: tasksData } = await supabaseServerClient.from("tasks").select("*").order("created_at", { ascending: false });
    if (tasksData) {
      const map = /* @__PURE__ */ new Map();
      const duplicateIds = [];
      const modifiedTasks = [];
      for (const rawTask of tasksData) {
        if (!rawTask || !rawTask.id) continue;
        const t = { ...rawTask };
        let wasModified = false;
        if (t.is_kajian_mudir_auto && t.is_daily_routine) {
          t.is_daily_routine = false;
          wasModified = true;
        }
        if (t.is_kajian_mudir_auto && t.title === "Isi Ringkasan & Catatan Kajian Mudir (Wajib Pukul 21:00)" && t.description) {
          const match = String(t.description).match(/kajian\s+"([^"]+)"/i);
          if (match && match[1]) {
            t.title = `Isi Ringkasan & Catatan Kajian: ${match[1].trim()} (Wajib 21:00)`;
            wasModified = true;
          }
        }
        const datePart = t.due_date || "nodate";
        let signature;
        if (t.is_kajian_mudir_auto) {
          const isNote2100 = String(t.title || "").includes("21:00");
          const kajianKey = t.kajian_id || t.description || String(t.title || "").trim().toLowerCase();
          signature = isNote2100 ? `kajian_note::${kajianKey}::${datePart}` : `kajian_prep::${kajianKey}::${datePart}`;
        } else {
          signature = `regular::${String(t.title || "").trim().toLowerCase()}::${datePart}`;
        }
        const existing = map.get(signature);
        if (!existing) {
          map.set(signature, t);
          if (wasModified) {
            modifiedTasks.push(t);
          }
        } else {
          if (!existing.completed && t.completed) {
            duplicateIds.push(existing.id);
            map.set(signature, t);
            if (wasModified) {
              modifiedTasks.push(t);
            }
          } else {
            duplicateIds.push(t.id);
          }
        }
      }
      const deduplicated = Array.from(map.values());
      const routineGroups = /* @__PURE__ */ new Map();
      for (const t of deduplicated) {
        if (t.is_daily_routine && !t.is_kajian_mudir_auto) {
          const normTitle = String(t.title || "").trim().toLowerCase();
          const group = routineGroups.get(normTitle) || [];
          group.push(t);
          routineGroups.set(normTitle, group);
        }
      }
      const staleRoutineIds = /* @__PURE__ */ new Set();
      routineGroups.forEach((group) => {
        if (group.length <= 1) return;
        group.sort((a, b) => {
          const dateA = a.due_date || (a.created_at ? String(a.created_at).slice(0, 10) : "");
          const dateB = b.due_date || (b.created_at ? String(b.created_at).slice(0, 10) : "");
          return String(dateB).localeCompare(String(dateA));
        });
        for (let i = 1; i < group.length; i++) {
          const older = group[i];
          if (older.completed) {
            older.is_daily_routine = false;
            if (older.category === "umum") {
              older.category = "rutin";
            }
            modifiedTasks.push(older);
          } else {
            staleRoutineIds.add(older.id);
            duplicateIds.push(older.id);
          }
        }
      });
      inMemoryState.tasks = deduplicated.filter((t) => !staleRoutineIds.has(t.id));
      if (duplicateIds.length > 0) {
        console.log(`[Server Task Deduplicator] Removing ${duplicateIds.length} duplicate tasks from Supabase:`, duplicateIds);
        await supabaseServerClient.from("tasks").delete().in("id", duplicateIds);
      }
      if (modifiedTasks.length > 0) {
        await supabaseServerClient.from("tasks").upsert(modifiedTasks);
      }
    }
    try {
      const { data: kajianData, error: kErr } = await supabaseServerClient.from("kajian_mudir").select("*");
      if (kajianData && Array.isArray(kajianData) && kajianData.length > 0) {
        inMemoryState.kajian = kajianData;
      } else if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
        inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
      }
    } catch {
      if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
        inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
      }
    }
    try {
      const { data: pelajaranData, error: pErr } = await supabaseServerClient.from("jadwal_pelajaran").select("*");
      if (pelajaranData && Array.isArray(pelajaranData) && pelajaranData.length > 0) {
        inMemoryState.pelajaran = pelajaranData;
      } else if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
        inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
      }
    } catch {
      if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
        inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
      }
    }
    const { data: goalsData } = await supabaseServerClient.from("goals").select("*");
    if (goalsData) {
      inMemoryState.goals = goalsData;
    }
    const { data: txData } = await supabaseServerClient.from("keuangan_transactions").select("*").order("date", { ascending: false }).limit(300);
    if (txData && txData.length > 0) {
      inMemoryState.transactions = txData;
    }
    const ledgerNote = notesData?.find((n) => n.id === "keuangan_ledger_data_v1");
    if (ledgerNote && ledgerNote.content) {
      try {
        const parsedLedger = JSON.parse(ledgerNote.content);
        if (Array.isArray(parsedLedger.transactions) && (!inMemoryState.transactions || inMemoryState.transactions.length === 0)) {
          inMemoryState.transactions = parsedLedger.transactions;
        }
        if (Array.isArray(parsedLedger.debts)) {
          inMemoryState.debts = parsedLedger.debts;
        }
        if (Array.isArray(parsedLedger.pockets)) {
          inMemoryState.pockets = parsedLedger.pockets;
        }
      } catch {
      }
    }
    const simNote = notesData?.find((n) => n.id === "mobile_networks_data_v1");
    if (simNote && simNote.content) {
      try {
        const parsedSims = JSON.parse(simNote.content);
        if (Array.isArray(parsedSims)) {
          inMemoryState.mobileCards = parsedSims;
        }
      } catch {
      }
    }
    const khutbahNote = notesData?.find((n) => n.id === "khutbah_vault_data_v1");
    if (khutbahNote && khutbahNote.content) {
      try {
        const parsedKhutbah = JSON.parse(khutbahNote.content);
        if (Array.isArray(parsedKhutbah)) {
          inMemoryState.khutbah = parsedKhutbah;
        }
      } catch {
      }
    }
    inMemoryState.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
    persistServerState();
    return true;
  } catch (err) {
    console.warn("[Server State Refresh Notice]:", err);
    return false;
  }
}
var isSchedulerRunning = false;
async function runAutonomousSchedulerCycle() {
  if (isSchedulerRunning) return;
  isSchedulerRunning = true;
  try {
    await refreshServerStateFromSupabase();
    if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
      inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
    }
    if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
      inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
    }
    const config = inMemoryState.gatewayConfig;
    if (!config || !config.enabled) {
      isSchedulerRunning = false;
      return;
    }
    const wibTime = getJakartaTimeInfo();
    const { dateStr, hour, minute, dayOfWeek, weekOfMonth } = wibTime;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );
    const isWindow0330 = hour === 3 && minute >= 30 || hour >= 4 && hour < 7;
    const isPastWindow0330 = hour >= 7;
    if (isPastWindow0330 && config.lastSent0330Date !== dateStr) {
      config.lastSent0330Date = dateStr;
      persistServerState();
    }
    const alreadySent0330Today = config.lastSent0330Date === dateStr || inFlight0330Date === dateStr;
    if (config.autoSend0330 !== false && isWindow0330 && !alreadySent0330Today) {
      inFlight0330Date = dateStr;
      console.log(`[AUTONOMOUS SCHEDULER] Executing 03:30 Kajian Reminder at ${wibTime.timeStr} WIB for date ${dateStr} to ${recipient}...`);
      config.lastSent0330Date = dateStr;
      persistServerState();
      const message0330 = buildServer0330KajianReminderMessage({
        allKajian: inMemoryState.kajian,
        wibTime
      });
      const res0330 = await executeServerWADispatch({
        phone: recipient,
        message: message0330,
        config,
        category: "Pengingat Kajian 03:30 Subuh (Server Daemon)"
      });
      if (res0330.success) {
        await markKajian0330ReminderCompleted(dateStr);
        console.log(`[AUTONOMOUS SCHEDULER] \u2705 03:30 Kajian Reminder successfully dispatched & locked as SELESAI for ${dateStr}!`);
        if (inMemoryState.telegramConfig.enabled && inMemoryState.telegramConfig.autoSendKajian && inMemoryState.telegramConfig.botToken && inMemoryState.telegramConfig.chatId) {
          try {
            const tgKajianMsg = buildTelegramKajianReply(inMemoryState.kajian, wibTime);
            await sendTelegramBotMessage({
              botToken: inMemoryState.telegramConfig.botToken,
              chatId: inMemoryState.telegramConfig.chatId,
              text: tgKajianMsg
            });
          } catch (tgErr) {
            console.warn("[AUTONOMOUS SCHEDULER] Notice dispatching 03:30 to Telegram:", tgErr);
          }
        }
      } else {
        inFlight0330Date = null;
        console.error(`[AUTONOMOUS SCHEDULER] \u274C Failed to dispatch 03:30 Kajian Reminder:`, res0330.message);
      }
    }
    const isWindow0400 = hour >= 4 && hour < 8;
    const isPastWindow0400 = hour >= 8;
    if (isPastWindow0400 && config.lastSent0400Date !== dateStr) {
      config.lastSent0400Date = dateStr;
      config.lastSent0530Date = dateStr;
      persistServerState();
    }
    const alreadySentToday = config.lastSent0400Date === dateStr || config.lastSent0530Date === dateStr || inFlightBriefingDate === dateStr;
    if (config.autoSend0530 !== false && isWindow0400 && !alreadySentToday) {
      inFlightBriefingDate = dateStr;
      console.log(`[AUTONOMOUS SCHEDULER] Executing 04:00 Subuh Briefing at ${wibTime.timeStr} WIB for date ${dateStr} to ${recipient}...`);
      config.lastSent0400Date = dateStr;
      config.lastSent0530Date = dateStr;
      persistServerState();
      const message = generateServerWhatsAppBriefing({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime
      });
      const res = await executeServerWADispatch({
        phone: recipient,
        message,
        config,
        category: "Briefing 04:00 Subuh (Server Daemon)"
      });
      if (res.success) {
        await markDailyBriefingCompleted(dateStr);
        console.log(`[AUTONOMOUS SCHEDULER] \u2705 04:00 Subuh Briefing successfully dispatched & locked as SELESAI for ${dateStr}!`);
        if (inMemoryState.telegramConfig.enabled && inMemoryState.telegramConfig.autoSendBriefing && inMemoryState.telegramConfig.botToken && inMemoryState.telegramConfig.chatId) {
          try {
            const tgBriefingMsg = buildTelegramBriefingReply({
              profile: inMemoryState.profile,
              tasks: inMemoryState.tasks,
              allKajian: inMemoryState.kajian,
              allPelajaran: inMemoryState.pelajaran,
              goals: inMemoryState.goals,
              wibTime
            });
            await sendTelegramBotMessage({
              botToken: inMemoryState.telegramConfig.botToken,
              chatId: inMemoryState.telegramConfig.chatId,
              text: tgBriefingMsg
            });
          } catch (tgErr) {
            console.warn("[AUTONOMOUS SCHEDULER] Notice dispatching 04:00 briefing to Telegram:", tgErr);
          }
        }
      } else {
        inFlightBriefingDate = null;
        console.error(`[AUTONOMOUS SCHEDULER] \u274C Failed to dispatch 04:00 Briefing:`, res.message);
      }
    }
    const isPast2100 = hour > 21 || hour === 21 && minute >= 0;
    if (config.autoSend2100 && isPast2100 && config.lastSent2100Date !== dateStr) {
      const todayKajian2 = (inMemoryState.kajian || []).filter(
        (k) => isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
      );
      const mandatoryKajian = todayKajian2.filter((k) => k.wajib_isi_jam_21);
      if (mandatoryKajian.length > 0) {
        const hasUnfilled = mandatoryKajian.some((k) => {
          const notesHistory = k.notes_history || [];
          return !notesHistory.some((n) => n.date === dateStr);
        });
        if (hasUnfilled) {
          console.log(`[AUTONOMOUS SCHEDULER] Executing 21:00 Night Kajian Reminder for ${mandatoryKajian.map((k) => k.title).join(", ")}...`);
          let reminderMsg = `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
          reminderMsg += `\u{1F54C} *PENGINGAT KAJIAN MUDIR (21:00 WIB)*
`;
          reminderMsg += `*COMMAND CENTER EKSEKUTIF*
`;
          reminderMsg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
          reminderMsg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${inMemoryState.profile.title_salutation || "Ustadz"} ${inMemoryState.profile.name || ""}.

`;
          reminderMsg += `Mengingatkan untuk meluangkan waktu sejenak mengisi ringkasan materi, faedah tausiyah, dan catatan evaluasi kajian mudir hari ini sebelum beristirahat:

`;
          mandatoryKajian.forEach((k, idx) => {
            reminderMsg += `${idx + 1}. *${k.title}* (_${k.mudir_name}_)
   \u23F0 Waktu: ${k.time_session || `${k.time_start} - ${k.time_end} WIB`} di ${k.location}
`;
          });
          reminderMsg += `
Catatan yang Anda isi malam ini akan otomatis diteruskan sebagai bahan briefing pada pertemuan pekan berikutnya.

`;
          reminderMsg += `Jazakumullahu Khairan wa Barakallahu Fiikum.
`;
          reminderMsg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
          reminderMsg += `_Pesan pengingat otomatis pukul 21:00 WIB dari Server Background Daemon_`;
          const res = await executeServerWADispatch({
            phone: recipient,
            message: reminderMsg,
            config,
            category: "Pengingat 21:00 Catatan Kajian"
          });
          if (res.success) {
            console.log(`[AUTONOMOUS SCHEDULER] \u2705 21:00 Kajian Notes reminder dispatched!`);
          }
        }
      }
      config.lastSent2100Date = dateStr;
      inMemoryState.gatewayConfig.lastSent2100Date = dateStr;
      persistServerState();
      if (supabaseServerClient) {
        try {
          await supabaseServerClient.from("notes").upsert({
            id: "wa_gateway_global_config",
            title: "WhatsApp Gateway Global System Settings",
            content: JSON.stringify(inMemoryState.gatewayConfig),
            category: "SystemConfig",
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch {
        }
      }
    }
    if (!inMemoryState.alertedKajianIds[dateStr]) {
      inMemoryState.alertedKajianIds[dateStr] = [];
    }
    const alertedToday = inMemoryState.alertedKajianIds[dateStr];
    const todayKajian = (inMemoryState.kajian || []).filter(
      (k) => isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
    );
    for (const k of todayKajian) {
      const lockKey = `${dateStr}::${k.id}`;
      if (alertedToday.includes(k.id) || config.alertedKajian1hIds?.[dateStr]?.includes(k.id) || inFlightKajian1hKeys.has(lockKey) || !k.time_start) {
        continue;
      }
      const [kHourStr, kMinStr] = k.time_start.split(":");
      const kHour = parseInt(kHourStr, 10);
      const kMin = parseInt(kMinStr, 10);
      const kajianTotalMin = kHour * 60 + kMin;
      const currentTotalMin = hour * 60 + minute;
      const diffMin = kajianTotalMin - currentTotalMin;
      if (diffMin >= 45 && diffMin <= 65) {
        inFlightKajian1hKeys.add(lockKey);
        console.log(`[AUTONOMOUS SCHEDULER] 1-hour ahead alert triggered for kajian: ${k.title}`);
        await markKajian1hReminderCompleted(dateStr, k.id);
        let alertMsg = `\u{1F54C} *PENGINGAT KAJIAN 1 JAM LAGI*
`;
        alertMsg += `\u{1F4C5} *${wibTime.formattedIndoDate}* \u2022 \u{1F319} *${wibTime.formattedHijriDate}*

`;
        alertMsg += `*${k.title}*
`;
        alertMsg += `\u23F0 Waktu: ${k.time_start} - ${k.time_end} WIB
`;
        alertMsg += `\u{1F464} Pemateri: ${k.mudir_name}
`;
        alertMsg += `\u{1F4CD} Lokasi: ${k.location}
`;
        alertMsg += `\u{1F4D6} Materi: ${k.materi}

`;
        alertMsg += `_Notifikasi otomatis dari Command Center Daemon_`;
        const alertRes = await executeServerWADispatch({
          phone: recipient,
          message: alertMsg,
          config,
          category: "Pengingat Kajian 1 Jam Lagi"
        });
        if (alertRes.success) {
          await markKajian1hReminderCompleted(dateStr, k.id);
          console.log(`[AUTONOMOUS SCHEDULER] \u2705 1-hour Kajian Reminder successfully dispatched & locked as SELESAI for ${k.title} (${dateStr})!`);
        } else {
          inFlightKajian1hKeys.delete(lockKey);
          inMemoryState.alertedKajianIds[dateStr] = (inMemoryState.alertedKajianIds[dateStr] || []).filter(
            (id) => id !== k.id
          );
          if (inMemoryState.gatewayConfig.alertedKajian1hIds?.[dateStr]) {
            inMemoryState.gatewayConfig.alertedKajian1hIds[dateStr] = inMemoryState.gatewayConfig.alertedKajian1hIds[dateStr].filter((id) => id !== k.id);
          }
          persistServerState();
          console.error(`[AUTONOMOUS SCHEDULER] \u274C Failed to dispatch 1-hour Kajian Reminder:`, alertRes.message);
        }
      }
    }
  } catch (err) {
    console.error("[AUTONOMOUS SCHEDULER ERROR]:", err);
  } finally {
    isSchedulerRunning = false;
  }
}
setInterval(runAutonomousSchedulerCycle, 3e4);
refreshServerStateFromSupabase().then(async () => {
  inMemoryState.gatewayConfig.apiKey = inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN;
  inMemoryState.gatewayConfig.recipientPhone = formatWhatsAppPhoneNumber(inMemoryState.gatewayConfig.recipientPhone || "6282247134797");
  const todayWib = getJakartaTimeInfo().dateStr;
  const hasSentTodayInLogs = (inMemoryState.dispatchLogs || []).some(
    (log) => log.status === "success" && String(log.timestamp || "").startsWith(todayWib.slice(0, 8)) && String(log.category || "").toLowerCase().includes("briefing")
  );
  if (inMemoryState.gatewayConfig.lastSent0400Date === todayWib || inMemoryState.gatewayConfig.lastSent0530Date === todayWib || hasSentTodayInLogs) {
    await markDailyBriefingCompleted(todayWib);
  }
  const wibInfo = getJakartaTimeInfo();
  const currentTotalMin = wibInfo.hour * 60 + wibInfo.minute;
  const alertedTodaySet = new Set(inMemoryState.alertedKajianIds[todayWib] || []);
  const todayScheduledKajian = (inMemoryState.kajian || []).filter((k) => {
    if (k.day_of_week !== wibInfo.dayOfWeek) return false;
    if (k.pattern_type === "all_weeks") return true;
    return Array.isArray(k.weeks) && k.weeks.includes(wibInfo.weekOfMonth);
  });
  for (const k of todayScheduledKajian) {
    if (k.time_start) {
      const [kh, km] = String(k.time_start).split(":").map(Number);
      const kTotalMin = kh * 60 + km;
      if (kTotalMin - currentTotalMin <= 65) {
        alertedTodaySet.add(k.id);
      }
    }
  }
  for (const log of inMemoryState.dispatchLogs || []) {
    if (log.status === "success" && String(log.category || "").includes("Pengingat Kajian 1 Jam")) {
      for (const k of todayScheduledKajian) {
        if (k.title && String(log.messagePreview || "").toLowerCase().includes(String(k.title).toLowerCase())) {
          alertedTodaySet.add(k.id);
        }
      }
    }
  }
  for (const kId of Array.from(alertedTodaySet)) {
    await markKajian1hReminderCompleted(todayWib, kId);
  }
  persistServerState();
  console.log("[Server Startup] Initial state hydration complete. Background Autonomous WhatsApp Scheduler active (04:00 WIB, H-1 Jam Kajian & 21:00 WIB).");
  runAutonomousSchedulerCycle();
});
var getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
};
app.post("/api/wa/send", async (req, res) => {
  try {
    const { provider = "fonnte", apiKey, apiUrl, phone, message, category, isAutoBriefing } = req.body;
    if (!phone || !message) {
      return res.status(400).json({ success: false, error: "Nomor telepon dan isi pesan wajib diisi" });
    }
    const todayWib = getJakartaTimeInfo().dateStr;
    if (isAutoBriefing && (inMemoryState.gatewayConfig.lastSent0400Date === todayWib || inMemoryState.gatewayConfig.lastSent0530Date === todayWib || inFlightBriefingDate === todayWib)) {
      return res.json({
        success: true,
        alreadyCompleted: true,
        message: `Briefing WA hari ini (${todayWib}) sudah berstatus SELESAI terkirim sebelumnya. Pengiriman ulang dibatalkan otomatis.`
      });
    }
    const config = {
      enabled: true,
      provider,
      apiKey: apiKey && String(apiKey).trim() ? String(apiKey).trim() : inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN,
      apiUrl: apiUrl || inMemoryState.gatewayConfig.apiUrl,
      recipientPhone: formatWhatsAppPhoneNumber(phone),
      autoSend0330: true,
      autoSend0530: true,
      autoSend2100: true
    };
    const result = await executeServerWADispatch({
      phone,
      message,
      config,
      category: category || "Manual Dispatch"
    });
    if (result.success) {
      await markDailyBriefingCompleted(todayWib);
      return res.json({
        success: true,
        dailyBriefingStatus: "selesai",
        lastSentDate: todayWib,
        alertedKajian1hIdsToday: inMemoryState.alertedKajianIds[todayWib] || [],
        message: result.message,
        response: result.response
      });
    } else {
      return res.status(500).json({ success: false, error: result.message, details: result.response });
    }
  } catch (error) {
    console.error("WhatsApp Gateway Dispatch Error:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Gagal mengirim pesan melalui WhatsApp Gateway"
    });
  }
});
app.post("/api/wa/sync-state", async (req, res) => {
  try {
    const { profile, tasks, kajian, pelajaran, goals, gatewayConfig } = req.body;
    const todayWib = getJakartaTimeInfo().dateStr;
    if (profile) inMemoryState.profile = { ...inMemoryState.profile, ...profile };
    if (tasks && Array.isArray(tasks) && tasks.length > 0) inMemoryState.tasks = tasks;
    if (kajian && Array.isArray(kajian) && kajian.length > 0) {
      inMemoryState.kajian = kajian;
    } else if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
      inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
    }
    if (pelajaran && Array.isArray(pelajaran) && pelajaran.length > 0) {
      inMemoryState.pelajaran = pelajaran;
    } else if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
      inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
    }
    if (goals && Array.isArray(goals) && goals.length > 0) inMemoryState.goals = goals;
    if (gatewayConfig) {
      const safeApiKey = gatewayConfig.apiKey && String(gatewayConfig.apiKey).trim() ? String(gatewayConfig.apiKey).trim() : inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN;
      const safeRecipient = gatewayConfig.recipientPhone && String(gatewayConfig.recipientPhone).trim() ? formatWhatsAppPhoneNumber(String(gatewayConfig.recipientPhone).trim()) : inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE;
      const preservedLast0330 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent0330Date,
        gatewayConfig.lastSent0330Date
      );
      const preservedLast0400 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent0400Date,
        inMemoryState.gatewayConfig.lastSent0530Date,
        gatewayConfig.lastSent0400Date,
        gatewayConfig.lastSent0530Date
      );
      const preservedLast2100 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent2100Date,
        gatewayConfig.lastSent2100Date
      );
      const mergedTodayAlerted = Array.from(/* @__PURE__ */ new Set([
        ...inMemoryState.alertedKajianIds[todayWib] || [],
        ...inMemoryState.gatewayConfig.alertedKajian1hIds?.[todayWib] || [],
        ...gatewayConfig.alertedKajian1hIds?.[todayWib] || []
      ]));
      inMemoryState.alertedKajianIds[todayWib] = mergedTodayAlerted;
      inMemoryState.gatewayConfig = {
        ...inMemoryState.gatewayConfig,
        ...gatewayConfig,
        apiKey: safeApiKey,
        recipientPhone: safeRecipient,
        lastSent0330Date: preservedLast0330,
        lastSent0400Date: preservedLast0400,
        lastSent0530Date: preservedLast0400,
        lastSent2100Date: preservedLast2100,
        alertedKajian1hIds: {
          ...inMemoryState.gatewayConfig.alertedKajian1hIds || {},
          ...gatewayConfig.alertedKajian1hIds || {},
          [todayWib]: mergedTodayAlerted
        }
      };
    }
    inMemoryState.lastSyncedAt = (/* @__PURE__ */ new Date()).toISOString();
    persistServerState();
    const isBriefingCompletedToday = inMemoryState.gatewayConfig.lastSent0400Date === todayWib || inMemoryState.gatewayConfig.lastSent0530Date === todayWib;
    const is0330CompletedToday = inMemoryState.gatewayConfig.lastSent0330Date === todayWib;
    return res.json({
      success: true,
      message: "State berhasil disinkronkan ke background daemon server.",
      serverTimeWib: getJakartaTimeInfo().timeStr + " WIB",
      lastSent0330Date: inMemoryState.gatewayConfig.lastSent0330Date,
      kajian0330Status: is0330CompletedToday ? "selesai" : "menunggu",
      lastSent0530Date: inMemoryState.gatewayConfig.lastSent0400Date,
      lastSent0400Date: inMemoryState.gatewayConfig.lastSent0400Date,
      dailyBriefingStatus: isBriefingCompletedToday ? "selesai" : "menunggu",
      alertedKajian1hIdsToday: inMemoryState.alertedKajianIds[todayWib] || [],
      cachedKajianCount: inMemoryState.kajian.length,
      cachedTasksCount: inMemoryState.tasks.length
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/health", async (_req, res) => {
  try {
    const wib = getJakartaTimeInfo();
    return res.json({
      status: "ok",
      service: "Personal Command Center Daemon",
      serverTimeWib: `${wib.timeStr} WIB`,
      date: wib.dateStr,
      scheduler: "active",
      telegramConnected: inMemoryState.telegramConfig.enabled,
      whatsappConnected: inMemoryState.gatewayConfig.enabled,
      cachedKajianCount: inMemoryState.kajian.length,
      cachedPelajaranCount: inMemoryState.pelajaran.length
    });
  } catch (err) {
    return res.json({ status: "ok", warning: err?.message });
  }
});
app.get("/api/cron/trigger", async (_req, res) => {
  try {
    await runAutonomousSchedulerCycle();
    const wib = getJakartaTimeInfo();
    return res.json({
      success: true,
      message: "Autonomous Scheduler successfully triggered & executed!",
      serverTimeWib: `${wib.timeStr} WIB`,
      date: wib.dateStr
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/wa/scheduler-status", async (_req, res) => {
  const wib = getJakartaTimeInfo();
  const config = inMemoryState.gatewayConfig;
  const todayKajian = (inMemoryState.kajian || []).filter(
    (k) => isServerKajianActiveToday(k, wib.dateStr, wib.dayOfWeek, wib.weekOfMonth)
  );
  const todayTasks = (inMemoryState.tasks || []).filter((t) => {
    if (t.completed) return false;
    return t.due_date === wib.dateStr || !t.due_date && t.is_daily_routine;
  });
  const isCompletedToday = config.lastSent0400Date === wib.dateStr || config.lastSent0530Date === wib.dateStr;
  const is0330CompletedToday = config.lastSent0330Date === wib.dateStr;
  const alertedKajian1hIdsToday = Array.from(/* @__PURE__ */ new Set([
    ...inMemoryState.alertedKajianIds[wib.dateStr] || [],
    ...config.alertedKajian1hIds?.[wib.dateStr] || []
  ]));
  const todayKajian1hStatuses = todayKajian.map((k) => ({
    id: k.id,
    title: k.title,
    time_start: k.time_session || k.time_start,
    status: alertedKajian1hIdsToday.includes(k.id) ? "selesai" : "menunggu"
  }));
  return res.json({
    active: true,
    serverTimeWib: `${wib.timeStr}:${String(wib.second).padStart(2, "0")} WIB`,
    wibDateStr: wib.dateStr,
    wibHour: wib.hour,
    wibMinute: wib.minute,
    lastSent0330Date: is0330CompletedToday ? wib.dateStr : config.lastSent0330Date || "Belum Terkirim Hari Ini",
    kajian0330Status: is0330CompletedToday ? "selesai" : "menunggu",
    lastSent0530Date: isCompletedToday ? wib.dateStr : config.lastSent0400Date || "Belum Terkirim Hari Ini",
    lastSent0400Date: isCompletedToday ? wib.dateStr : config.lastSent0400Date || "Belum Terkirim Hari Ini",
    lastSent2100Date: config.lastSent2100Date || "Belum Terkirim Hari Ini",
    dailyBriefingStatus: isCompletedToday ? "selesai" : "menunggu",
    alertedKajian1hIdsToday,
    todayKajian1hStatuses,
    autoSend0330: config.autoSend0330 !== false,
    autoSend0530: config.autoSend0530,
    autoSend2100: config.autoSend2100,
    provider: config.provider,
    recipientPhone: config.recipientPhone || DEFAULT_RECIPIENT_PHONE,
    todayKajianCount: todayKajian.length,
    todayTasksCount: todayTasks.length,
    dataSource: supabaseServerClient ? "Supabase Realtime + Local Server Cache" : "Local Server Cache",
    uptimeSeconds: Math.round(process.uptime()),
    dispatchLogs: inMemoryState.dispatchLogs || []
  });
});
app.post("/api/wa/cron/simulate-0330", async (_req, res) => {
  try {
    await refreshServerStateFromSupabase();
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );
    const message = buildServer0330KajianReminderMessage({
      allKajian: inMemoryState.kajian,
      wibTime
    });
    const result = await executeServerWADispatch({
      phone: recipient,
      message,
      config,
      category: "Pengingat Kajian 03:30 Subuh (Manual Simulasi)"
    });
    if (result.success) {
      await markKajian0330ReminderCompleted(wibTime.dateStr);
    }
    return res.json({
      success: result.success,
      message: result.message,
      serverTimeWib: wibTime.timeStr + " WIB",
      dispatchedMessagePreview: message
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.post("/api/wa/cron/simulate-0530", async (_req, res) => {
  try {
    await refreshServerStateFromSupabase();
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );
    const message = generateServerWhatsAppBriefing({
      profile: inMemoryState.profile,
      tasks: inMemoryState.tasks,
      allKajian: inMemoryState.kajian,
      allPelajaran: inMemoryState.pelajaran,
      goals: inMemoryState.goals,
      wibTime
    });
    const result = await executeServerWADispatch({
      phone: recipient,
      message,
      config,
      category: "Briefing 04:00 Subuh (Server Daemon)"
    });
    if (result.success) {
      await markDailyBriefingCompleted(wibTime.dateStr);
    }
    return res.json({
      success: result.success,
      message: result.message,
      previewMessage: message,
      serverWibTime: `${wibTime.timeStr} WIB (${wibTime.formattedIndoDate})`,
      recipient,
      response: result.response
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.post("/api/wa/cron/simulate-2100", async (_req, res) => {
  try {
    await refreshServerStateFromSupabase();
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = config.recipientPhone || inMemoryState.profile?.phone || "081234567890";
    const todayKajian = (inMemoryState.kajian || []).filter((k) => {
      if (k.day_of_week !== wibTime.dayOfWeek) return false;
      if (k.pattern_type === "all_weeks") return true;
      return Array.isArray(k.weeks) && k.weeks.includes(wibTime.weekOfMonth);
    });
    let reminderMsg = `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
    reminderMsg += `\u{1F54C} *PENGINGAT KAJIAN MUDIR (21:00 WIB - SIMULASI)*
`;
    reminderMsg += `*COMMAND CENTER EKSEKUTIF*
`;
    reminderMsg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
    reminderMsg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${inMemoryState.profile.title_salutation || "Ustadz"} ${inMemoryState.profile.name || ""}.

`;
    reminderMsg += `Mengingatkan untuk mengisi ringkasan materi, faedah tausiyah, dan catatan evaluasi kajian mudir hari ini (${wibTime.formattedIndoDate}):

`;
    if (todayKajian.length > 0) {
      todayKajian.forEach((k, idx) => {
        reminderMsg += `${idx + 1}. *${k.title}* (_${k.mudir_name}_)
   \u23F0 Waktu: ${k.time_start} - ${k.time_end} WIB di ${k.location}
`;
      });
    } else {
      reminderMsg += `\u2022 _(Contoh Simulasi Kajian Pekan Ini)_
`;
    }
    reminderMsg += `
_Pesan pengingat dikirim oleh Server Background Autonomous Daemon (Aplikasi tidak perlu dibuka)_`;
    const result = await executeServerWADispatch({
      phone: recipient,
      message: reminderMsg,
      config,
      category: "Simulasi Pengingat 21:00"
    });
    return res.json({
      success: result.success,
      message: result.message,
      previewMessage: reminderMsg,
      serverWibTime: `${wibTime.timeStr} WIB`,
      recipient,
      response: result.response
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
function escapeTgHtml(text) {
  return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function sendTelegramChatAction(token, chatId, action = "typing") {
  try {
    if (!token || !chatId) return;
    await fetch(`https://api.telegram.org/bot${token}/sendChatAction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: String(chatId), action })
    });
  } catch {
  }
}
function formatGeminiForTelegram(rawMarkdown) {
  if (!rawMarkdown) return "";
  let str = rawMarkdown.trim();
  str = str.replace(/^###\s*(.+)$/gm, "<b>$1</b>");
  str = str.replace(/^##\s*(.+)$/gm, "<b>$1</b>");
  str = str.replace(/^#\s*(.+)$/gm, "<b>$1</b>");
  str = str.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");
  str = str.replace(/__(.*?)__/g, "<b>$1</b>");
  str = str.replace(/```(?:[a-zA-Z]*)\n([\s\S]*?)```/g, "<pre>$1</pre>");
  str = str.replace(/`([^`]+)`/g, "<code>$1</code>");
  str = str.replace(/^\s*[-*]\s+/gm, "\u2022 ");
  return str;
}
async function sendTelegramBotMessage(options) {
  const token = (options.botToken || inMemoryState.telegramConfig.botToken || "").trim();
  const targetChatId = (options.chatId || inMemoryState.telegramConfig.chatId || "").trim();
  const text = (options.text || "").trim();
  if (!token) return { success: false, message: "Bot Token Telegram belum dikonfigurasi." };
  if (!targetChatId) return { success: false, message: "Chat ID Telegram belum diisi." };
  if (!text) return { success: false, message: "Pesan Telegram tidak boleh kosong." };
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: targetChatId,
        text,
        parse_mode: options.parseMode || "HTML",
        disable_web_page_preview: true
      })
    });
    const data = await response.json();
    if (!data.ok && options.parseMode && String(data.description || "").includes("can't parse entities")) {
      const fallbackRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: targetChatId,
          text: text.replace(/<[^>]+>/g, ""),
          disable_web_page_preview: true
        })
      });
      const fallbackData = await fallbackRes.json();
      if (fallbackData.ok) {
        return { success: true, message: "Pesan berhasil terkirim ke Telegram!", data: fallbackData.result };
      }
    }
    const logEntry = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      direction: "outgoing",
      chatId: targetChatId,
      commandOrText: text.slice(0, 140),
      status: data.ok ? "success" : "failed",
      error: data.ok ? void 0 : data.description
    };
    inMemoryState.telegramLogs = [logEntry, ...inMemoryState.telegramLogs || []].slice(0, 60);
    persistServerState();
    if (data.ok) {
      return { success: true, message: "Pesan berhasil terkirim ke Telegram!", data: data.result };
    }
    return { success: false, message: data.description || "Gagal mengirim pesan via Telegram" };
  } catch (err) {
    const logEntry = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      direction: "outgoing",
      chatId: targetChatId,
      commandOrText: text.slice(0, 140),
      status: "failed",
      error: err?.message
    };
    inMemoryState.telegramLogs = [logEntry, ...inMemoryState.telegramLogs || []].slice(0, 60);
    persistServerState();
    return { success: false, message: "Kesalahan jaringan Telegram: " + err?.message };
  }
}
function parseServerIntent(text) {
  const raw = (text || "").trim().toLowerCase();
  const now = /* @__PURE__ */ new Date();
  const todayDate = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
  const todayStr = todayDate.toISOString().slice(0, 10);
  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);
  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);
  let targetDateStr = todayStr;
  let dateLabel = "Hari Ini";
  if (raw.includes("besok")) {
    targetDateStr = tomorrowStr;
    dateLabel = "Besok";
  } else if (raw.includes("kemarin")) {
    targetDateStr = yesterdayStr;
    dateLabel = "Kemarin";
  } else if (raw.includes("lusa")) {
    const lusaDate = new Date(todayDate);
    lusaDate.setDate(lusaDate.getDate() + 2);
    targetDateStr = lusaDate.toISOString().slice(0, 10);
    dateLabel = "Lusa";
  }
  let intent = "unknown";
  if (raw === "/start" || raw === "/bantuan" || raw === "/help" || raw === "bantuan" || raw === "help" || raw === "panduan" || raw === "menu") {
    intent = "bantuan";
  } else if (raw.startsWith("/tugas") || raw === "tugas" || raw === "tugas hari ini" || raw === "tugas besok" || raw === "ada tugas apa" || raw === "ada tugas apa aja" || raw === "daftar tugas" || raw === "pekerjaan hari ini") {
    intent = "tugas";
  } else if (raw.startsWith("/kajian") || raw === "kajian" || raw === "kajian hari ini" || raw === "kajian besok" || raw === "jadwal mudir" || raw === "jadwal kajian" || raw === "jadwal kajian hari ini") {
    intent = "kajian";
  } else if (raw.startsWith("/pelajaran") || raw === "pelajaran" || raw === "jadwal pelajaran" || raw === "jadwal santri" || raw === "halaqah" || raw === "halaqah santri" || raw === "kbm santri") {
    intent = "pelajaran";
  } else if (raw.startsWith("/target") || raw === "target" || raw === "target hari ini" || raw === "tilawah" || raw === "mutabaah" || raw === "mutabaah hari ini" || raw === "dzikir") {
    intent = "target";
  } else if (raw.startsWith("/briefing") || raw === "briefing" || raw === "ringkasan" || raw === "ringkasan hari ini" || raw === "briefing hari ini" || raw === "briefing besok" || raw === "besok" || raw === "hari ini" || raw === "besok?" || raw === "hari ini?") {
    intent = "briefing";
  } else if (raw.startsWith("/keuangan") || raw.startsWith("/kas") || raw === "uang" || raw === "keuangan" || raw === "kas" || raw === "saldo" || raw === "saldo kas" || raw === "kas hari ini" || raw === "keuangan hari ini" || raw === "rekap kas") {
    intent = "keuangan";
  }
  return { intent, targetDateStr, dateLabel };
}
function buildTelegramTasksReply(tasks, todayStr, formattedIndoDate, dateLabel = "Hari Ini") {
  const pendingTasks = (tasks || []).filter((t) => {
    if (dateLabel === "Besok") {
      return !t.completed && t.due_date === todayStr;
    }
    if (t.completed) return false;
    return t.due_date === todayStr || Boolean(t.due_date && t.due_date < todayStr) || !t.due_date && t.is_daily_routine;
  });
  const completedToday = (tasks || []).filter(
    (t) => t.completed && (t.due_date === todayStr || String(t.created_at || "").startsWith(todayStr))
  );
  let labelUpper = dateLabel.toUpperCase();
  let msg = `\u{1F4CB} <b>DAFTAR TUGAS (${labelUpper})</b>
`;
  msg += `\u{1F4C5} Tanggal: <code>${todayStr}</code> (${formattedIndoDate})
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  if (pendingTasks.length === 0) {
    msg += `\u2705 <b>Alhamdulillah, semua tugas untuk ${dateLabel.toLowerCase()} telah rampung!</b>
`;
    if (completedToday.length > 0) {
      msg += `<i>(${completedToday.length} tugas telah selesai)</i>
`;
    }
  } else {
    msg += `\u23F3 <b>${pendingTasks.length} Tugas Menunggu Diselesaikan:</b>

`;
    pendingTasks.forEach((t, idx) => {
      const pBadge = t.priority === "urgent" ? "\u{1F534} [URGENT]" : t.priority === "high" ? "\u{1F534} [HIGH]" : t.priority === "medium" ? "\u{1F7E1} [MED]" : "\u{1F7E2} [LOW]";
      const isOverdue = Boolean(t.due_date && t.due_date < todayStr && dateLabel === "Hari Ini");
      const overdueTag = isOverdue ? ` \u26A0\uFE0F <i>[Terlewat Deadline: ${t.due_date}]</i>` : "";
      const timeTag = t.due_time ? ` (Pukul ${t.due_time} WIB)` : "";
      msg += `${idx + 1}. ${pBadge} <b>${escapeTgHtml(t.title)}</b>${timeTag}${overdueTag}
`;
      if (t.description) {
        msg += `   <i>${escapeTgHtml(t.description)}</i>
`;
      }
    });
    if (completedToday.length > 0 && dateLabel === "Hari Ini") {
      msg += `
\u2705 <i>${completedToday.length} tugas lainnya sudah selesai hari ini.</i>
`;
    }
  }
  msg += `
\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `\u{1F4A1} <i>Ketik /bantuan untuk daftar perintah, atau <code>/tambah &lt;judul&gt;</code> untuk menambah tugas baru.</i>`;
  return msg;
}
function buildTelegramKajianReply(kajianList, wib, dateLabel = "Hari Ini") {
  const todayKajian = (kajianList || []).filter(
    (k) => isServerKajianActiveToday(k, wib.dateStr, wib.dayOfWeek, wib.weekOfMonth)
  );
  let labelUpper = dateLabel.toUpperCase();
  let msg = `\u{1F54C} <b>AGENDA KAJIAN MUDIR (${labelUpper})</b>
`;
  msg += `\u{1F4C5} Tanggal: <code>${wib.dateStr}</code> (${wib.formattedIndoDate})
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  if (todayKajian.length === 0) {
    msg += `\u2022 <i>Tidak ada agenda kajian mudir yang terjadwal untuk ${dateLabel.toLowerCase()}.</i>
`;
  } else {
    todayKajian.forEach((k, idx) => {
      let timeLabel = "";
      if (k.time_session && k.time_session.trim()) {
        timeLabel = k.time_session.trim();
      } else if (k.time_start && k.time_end) {
        timeLabel = `${k.time_start} - ${k.time_end} WIB`;
      } else if (k.time_start) {
        timeLabel = `${k.time_start} WIB`;
      } else {
        timeLabel = "Waktu Fleksibel";
      }
      msg += `<b>${idx + 1}. ${escapeTgHtml(k.title)}</b>
`;
      msg += `   \u23F0 Waktu: <b>${timeLabel}</b>
`;
      msg += `   \u{1F464} Pemateri: <i>${escapeTgHtml(k.mudir_name)}</i>
`;
      msg += `   \u{1F4CD} Lokasi: ${escapeTgHtml(k.location)}
`;
      msg += `   \u{1F4D6} Materi: ${escapeTgHtml(k.materi)}
`;
      if (k.kitab_rujukan) {
        msg += `   \u{1F4DA} Kitab: <i>${escapeTgHtml(k.kitab_rujukan)}</i>
`;
      }
      if (k.notes_history && k.notes_history.length > 0) {
        const priorNotes = [...k.notes_history].filter((n) => !n.date || n.date < wib.dateStr).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
        const lastNote = priorNotes[0] || k.notes_history[0];
        if (lastNote && (lastNote.ringkasan || lastNote.materi_dibahas)) {
          const summary = lastNote.ringkasan || lastNote.materi_dibahas;
          msg += `   \u{1F4DD} <i>Sesi Lalu: "${escapeTgHtml(summary)}"</i>
`;
        }
      }
      if (k.wajib_isi_jam_21) {
        msg += `   \u26A0\uFE0F <i>Wajib mengisi resume tausiyah pukul 21:00 WIB</i>
`;
      }
      msg += `
`;
    });
  }
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `\u{1F4A1} <i>Ketik /tugas untuk memeriksa pekerjaan harian.</i>`;
  return msg;
}
function buildTelegramPelajaranReply(pelajaranList, wib, dateLabel = "Hari Ini") {
  const todayPelajaran = (pelajaranList || []).filter((p) => Number(p.hari) === Number(wib.dayOfWeek));
  let labelUpper = dateLabel.toUpperCase();
  let msg = `\u{1F393} <b>JADWAL PELAJARAN & HALAQAH SANTRI (${labelUpper})</b>
`;
  msg += `\u{1F4C5} Tanggal: <code>${wib.dateStr}</code> (${wib.formattedIndoDate})
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  if (todayPelajaran.length === 0) {
    msg += `\u2022 <i>Tidak ada jadwal pelajaran santri terjadwal untuk ${dateLabel.toLowerCase()}.</i>
`;
  } else {
    todayPelajaran.forEach((p, idx) => {
      msg += `<b>${idx + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] ${escapeTgHtml(p.mata_pelajaran)}</b>
`;
      msg += `   \u2022 Pengajar: <i>${escapeTgHtml(p.asatidz)}</i>
`;
      msg += `   \u2022 Ruang: ${escapeTgHtml(p.ruang_kelas)} (${p.kategori})
`;
      if (p.kitab) {
        msg += `   \u2022 Kitab: <i>${escapeTgHtml(p.kitab)}</i>
`;
      }
    });
  }
  msg += `
\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`;
  return msg;
}
function buildTelegramGoalsReply(goals) {
  let msg = `\u{1F3AF} <b>PROGRES TARGET & DISIPLIN HARIAN</b>
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  if (!goals || goals.length === 0) {
    msg += `\u2022 <i>Belum ada target yang dikonfigurasi.</i>
`;
  } else {
    goals.forEach((g, idx) => {
      const pct = g.target_value > 0 ? Math.min(100, Math.round(g.current_value / g.target_value * 100)) : 0;
      const statusIcon = g.completed || pct >= 100 ? "\u2705" : "\u23F3";
      const typeLabel = g.is_daily_routine ? "Harian" : "Jangka Panjang";
      msg += `${statusIcon} <b>${idx + 1}. ${escapeTgHtml(g.title)}</b> (${typeLabel})
`;
      msg += `   Capaian: <b>${g.current_value}/${g.target_value} ${g.unit || ""}</b> (${pct}%)
`;
      if (g.description) {
        msg += `   <i>${escapeTgHtml(g.description)}</i>
`;
      }
    });
  }
  msg += `
\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`;
  return msg;
}
function buildTelegramHelpReply(profile) {
  const salutation = profile?.title_salutation || "Ustadz";
  const name = profile?.name ? ` ${profile.name}` : "";
  let msg = `\u{1F916} <b>COMMAND CENTER TELEGRAM ASISTEN</b>
`;
  msg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation}${name}.

`;
  msg += `Asisten siap melayani Anda memantau seluruh aktivitas markaz secara realtime.

`;
  msg += `\u{1F4CC} <b>Perintah Cepat yang Tersedia:</b>
`;
  msg += `\u2022 /tugas \u2014 Menampilkan daftar tugas pending hari ini
`;
  msg += `\u2022 /kajian \u2014 Jadwal kajian mudir & materi pertemuan lalu
`;
  msg += `\u2022 /pelajaran \u2014 Jadwal KBM & halaqah santri hari ini
`;
  msg += `\u2022 /target \u2014 Progres capaian target rutin harian (tilawah, dzikir, dll)
`;
  msg += `\u2022 /briefing \u2014 Ringkasan eksekutif lengkap hari ini
`;
  msg += `\u2022 /keuangan \u2014 Rekap kas, total pengeluaran & pemasukan bulan ini
`;
  msg += `\u2022 /keluar &lt;nominal&gt; &lt;keterangan&gt; \u2014 Catat pengeluaran cepat
`;
  msg += `\u2022 /masuk &lt;nominal&gt; &lt;keterangan&gt; \u2014 Catat pemasukan cepat
`;
  msg += `\u2022 /tambah &lt;judul&gt; \u2014 Tambah tugas baru ke Command Center
`;
  msg += `\u2022 /kirimwa [nomor/grup] | &lt;pesan&gt; \u2014 Kirim pesan WhatsApp langsung dari bot ini
`;
  msg += `\u2022 /bantuan \u2014 Tampilkan daftar panduan perintah ini

`;
  msg += `\u{1F4F8} <b>Catat Keuangan Hanya dengan Foto:</b>
`;
  msg += `Cukup kirimkan <b>foto struk kasir, nota belanja, kwitansi, atau bukti transfer Bank/QRIS</b> ke bot ini. AI Gemini akan otomatis memindai nominal, rincian item, kategori, dan mencatatkannya ke Kas Keuangan Anda!

`;
  msg += `\u{1F4AC} <b>Bisa Diajak Ngobrol Bebas (AI Interaktif):</b>
`;
  msg += `Ketik apa saja dengan bahasa sehari-hari! Anda bisa berdiskusi santai, meminta nasehat saat lelah, brainstorming ide khutbah/kultum, bertanya prioritas hari ini, atau minta: <i>"tolong catatkan tugas besok..."</i> dan asisten akan otomatis mengerjakannya.`;
  return msg;
}
function buildTelegramBriefingReply(context) {
  const { profile, tasks, allKajian, allPelajaran, goals, wibTime } = context;
  const salutation = profile?.title_salutation || "Ustadz";
  const name = profile?.name ? ` ${profile.name}` : "";
  const pendingTasks = (tasks || []).filter((t) => !t.completed);
  const urgentTasks = pendingTasks.filter((t) => t.priority === "urgent" || t.priority === "high");
  const todayKajian = (allKajian || []).filter(
    (k) => isServerKajianActiveToday(k, wibTime.dateStr, wibTime.dayOfWeek, wibTime.weekOfMonth)
  );
  const todayPelajaran = (allPelajaran || []).filter((p) => Number(p.hari) === Number(wibTime.dayOfWeek));
  let msg = `\u{1F305} <b>BRIEFING EKSEKUTIF HARIAN COMMAND CENTER</b>
`;
  msg += `\u{1F4C5} Tanggal: <code>${wibTime.dateStr}</code> (${wibTime.formattedIndoDate})
`;
  msg += `\u{1F464} Ditujukan untuk: <b>${escapeTgHtml(salutation)}${escapeTgHtml(name)}</b>
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  msg += `\u{1F4CA} <b>Ringkasan Beban Kerja Hari Ini:</b>
`;
  msg += `\u2022 \u{1F54C} Kajian Mudir: <b>${todayKajian.length} agenda</b>
`;
  msg += `\u2022 \u{1F393} Jadwal Santri: <b>${todayPelajaran.length} sesi ta'lim</b>
`;
  msg += `\u2022 \u{1F4CB} Tugas Aktif: <b>${pendingTasks.length} task</b> (${urgentTasks.length} prioritas tinggi)
`;
  msg += `\u2022 \u{1F3AF} Target Disiplin: <b>${(goals || []).length} target rutin</b>

`;
  if (todayKajian.length > 0) {
    msg += `\u{1F54C} <b>Kajian Hari Ini:</b>
`;
    todayKajian.forEach((k, i) => {
      const time = k.time_session || (k.time_start ? `${k.time_start} WIB` : "Fleksibel");
      msg += `  ${i + 1}. <b>${escapeTgHtml(k.title)}</b> (${time} @ ${escapeTgHtml(k.location)})
`;
    });
    msg += `
`;
  }
  if (urgentTasks.length > 0) {
    msg += `\u26A1 <b>Tugas Utama / Prioritas:</b>
`;
    urgentTasks.slice(0, 3).forEach((t, i) => {
      msg += `  ${i + 1}. <b>${escapeTgHtml(t.title)}</b>${t.due_time ? ` (${t.due_time} WIB)` : ""}
`;
    });
    msg += `
`;
  }
  msg += `\u{1F4A1} <i>Ketik /tugas untuk rincian semua pekerjaan atau /kajian untuk detail materi.</i>
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501`;
  return msg;
}
function buildTelegramKeuanganSummaryReply(transactions, wib) {
  const allTx = Array.isArray(transactions) ? transactions : [];
  const currentYm = (wib?.dateStr || "").slice(0, 7);
  const [yearStr, monthStr] = (wib?.dateStr || "").split("-");
  const monthIdx = parseInt(monthStr || "1", 10) - 1;
  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember"
  ];
  const periodeLabel = `${monthNames[monthIdx] || "Bulan Ini"} ${yearStr || ""}`;
  const monthTx = allTx.filter((t) => t.date && t.date.startsWith(currentYm));
  let totalIncome = 0;
  let totalExpense = 0;
  monthTx.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (t.type === "income") {
      totalIncome += amt;
    } else {
      totalExpense += amt;
    }
  });
  const netBalance = totalIncome - totalExpense;
  const fmt = (n) => new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Math.abs(n));
  let msg = `\u{1F4B0} <b>REKAP KAS & KEUANGAN BULAN INI</b>
`;
  msg += `\u{1F4C5} Periode: <b>${periodeLabel}</b>

`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
  msg += `\u{1F7E2} <b>Pemasukan:</b> +${fmt(totalIncome)}
`;
  msg += `\u{1F534} <b>Pengeluaran:</b> -${fmt(totalExpense)}
`;
  msg += `\u{1F4CA} <b>Arus Kas Bersih:</b> ${netBalance >= 0 ? "+" : "-"}${fmt(netBalance)}
`;
  msg += `\u{1F9FE} <b>Total Catatan:</b> ${monthTx.length} transaksi
`;
  msg += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
  if (monthTx.length > 0) {
    msg += `\u{1F552} <b>4 Transaksi Terkini:</b>
`;
    const sorted = [...monthTx].sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 4);
    sorted.forEach((t, i) => {
      const isInc = t.type === "income";
      msg += ` ${i + 1}. ${isInc ? "\u{1F7E2}" : "\u{1F534}"} <b>${escapeTgHtml(t.title)}</b> (${fmt(t.amount)})
`;
      msg += `     <i>${t.date} \u2022 ${escapeTgHtml(t.category)} \u2022 ${escapeTgHtml(t.payment_method || "Tunai")}</i>
`;
    });
    msg += `
`;
  }
  msg += `\u{1F4A1} <b>Cara Cepat Catat Keuangan:</b>
`;
  msg += `\u2022 <b>Kirim Foto:</b> Cukup kirim foto struk, nota, atau bukti transfer ke bot ini.
`;
  msg += `\u2022 <b>Ketik Manual:</b> <code>/keluar 45000 Makan siang</code> atau <code>/masuk 500000 Donasi</code>`;
  return msg;
}
async function handleTelegramPhotoFinance(message, botToken, chatId, senderName) {
  let fileId = "";
  let mimeType = "image/jpeg";
  if (Array.isArray(message.photo) && message.photo.length > 0) {
    const bestPhoto = message.photo[message.photo.length - 1];
    fileId = bestPhoto.file_id;
    mimeType = "image/jpeg";
  } else if (message.document && message.document.mime_type?.startsWith("image/")) {
    fileId = message.document.file_id;
    mimeType = message.document.mime_type;
  }
  if (!fileId) return false;
  console.log(`[Telegram Finance AI] Memindai foto bukti transaksi dari ${senderName} (file_id: ${fileId})`);
  await sendTelegramBotMessage({
    botToken,
    chatId: String(chatId),
    text: `\u{1F50D} <b>Menganalisis foto bukti transaksi...</b>

AI Gemini sedang membaca struk/bukti transfer Anda. Mohon tunggu beberapa detik...`
  }).catch(() => {
  });
  try {
    const getFileRes = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`);
    if (!getFileRes.ok) {
      throw new Error(`Gagal menghubungi Telegram API (HTTP ${getFileRes.status})`);
    }
    const fileInfo = await getFileRes.json();
    if (!fileInfo.ok || !fileInfo.result?.file_path) {
      throw new Error(fileInfo.description || "Tidak menemukan file_path dari Telegram");
    }
    const filePath = fileInfo.result.file_path;
    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;
    const imgRes = await fetch(downloadUrl);
    if (!imgRes.ok) {
      throw new Error(`Gagal mengunduh gambar bukti (HTTP ${imgRes.status})`);
    }
    const arrayBuffer = await imgRes.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const ai = getGenAIClient();
    if (!ai) {
      await sendTelegramBotMessage({
        botToken,
        chatId: String(chatId),
        text: `\u26A0\uFE0F <b>Koneksi AI Tidak Tersedia:</b> Kunci <code>GEMINI_API_KEY</code> belum terkonfigurasi di server backend.`
      });
      return true;
    }
    const userCaption = (message.caption || "").trim();
    const wib = getJakartaTimeInfo();
    const systemInstruction = `Anda adalah asisten AI akuntansi dan keuangan profesional Indonesia untuk Command Center Pribadi Markaz / Pesantren / Lembaga.
Tugas Anda adalah membaca dan menganalisis foto bukti pembayaran, struk belanja (Indomaret, Alfamart, toko ATK, warung, supermarket, dsb), nota kontan/faktur, kwitansi manual bertulis tangan, bukti transfer bank (BCA, BSI, Mandiri, BRI, Bank Jago, dsb), bukti QRIS, atau tangkapan layar e-wallet (GoPay, OVO, ShopeePay, Dana).

Keluarkan hasil analisis HANYA dalam format JSON valid dengan field berikut:
{
  "is_financial": boolean (true jika gambar adalah bukti transaksi keuangan/struk/nota/bukti transfer/tagihan/kwitansi, false jika gambar bukan transaksi keuangan sama sekali),
  "title": string (judul ringkas deskriptif dalam Bahasa Indonesia yang formal dan jelas, misalnya: "Belanja ATK Kantor", "Beli Kertas HVS & Spidol", "Transfer Donasi Operasional", "Beli Token Listrik PLN", "Konsumsi Rapat Pengajar", "Bensin Piket Motor", "Makan Siang Resto"),
  "amount": number (TOTAL nominal rupiah murni angka bulat positif. WAJIB cari angka Total / Grand Total / Jumlah Pembayaran / Nominal Transfer. Abaikan titik/koma pemisah ribuan. Contoh: 145000),
  "type": "expense" | "income" (apakah ini pengeluaran "expense" seperti belanja, bayar tagihan, beli barang, transfer keluar, atau pemasukan "income" seperti transfer masuk, donasi diterima, gaji/honor diterima, penjualan),
  "category": string (kategori paling sesuai: "Konsumsi", "Operasional", "Transport & Bensin", "Pendidikan & Santri", "Utilitas & Listrik", "Sedekah / Infaq", "Pemasukan / Donasi", "Honor & Gaji", "Kesehatan", "Belanja Modal", "Lain-lain"),
  "payment_method": "Tunai / Kas" | "Bank Syariah / Transfer" | "E-Wallet / QRIS" (pilih yang paling sesuai berdasarkan jenis bukti; struk kasir biasanya "Tunai / Kas" atau "E-Wallet / QRIS", bukti m-banking adalah "Bank Syariah / Transfer"),
  "date": string (format "YYYY-MM-DD" jika ada tanggal tercetak pada struk/bukti transfer, atau gunakan "${wib.dateStr}" jika tidak terbaca jelas),
  "merchant_or_sender": string (nama toko/merchant/nama pengirim/bank yang tertera pada struk jika ada),
  "items": string[] (daftar item barang atau jasa yang dibeli jika tertera di struk, maksimal 5 item utama),
  "notes": string (rincian catatan tambahan seperti nomor referensi, nama toko/penerima, atau ringkasan barang),
  "message_if_not_financial": string (penjelasan ramah jika gambar bukan bukti transaksi keuangan)
}`;
    const promptText = `Analisis foto bukti transaksi ini.${userCaption ? ` Catatan tambahan dari pengguna: "${userCaption}".` : ""} Tanggal hari ini di Indonesia (WIB): ${wib.dateStr} (${wib.formattedIndoDate}). Pastikan mendeteksi nominal total angka dengan akurat dan menentukan apakah ini pengeluaran (expense) atau pemasukan (income).`;
    const aiResponse = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data
            }
          },
          {
            text: promptText
          }
        ]
      },
      config: {
        systemInstruction,
        responseMimeType: "application/json"
      }
    });
    const rawJsonText = aiResponse.text || "";
    let parsedResult = null;
    try {
      parsedResult = JSON.parse(rawJsonText.trim());
    } catch {
      const cleaned = rawJsonText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      parsedResult = JSON.parse(cleaned);
    }
    if (!parsedResult || !parsedResult.is_financial || !parsedResult.amount || Number(parsedResult.amount) <= 0) {
      let notFinMsg = `\u26A0\uFE0F <b>FOTO BUKTI KEUANGAN TIDAK TERDETEKSI</b>

`;
      notFinMsg += `${escapeTgHtml(parsedResult?.message_if_not_financial || "AI tidak dapat mendeteksi bukti transaksi yang sah atau nominal rupiah dari foto yang dikirimkan.")}

`;
      notFinMsg += `\u{1F4A1} <b>Panduan Penggunaan:</b>
`;
      notFinMsg += `Kirimkan foto yang jelas dari:
`;
      notFinMsg += `\u2022 Struk kasir belanja (Indomaret, Alfamart, Toko ATK, dsb)
`;
      notFinMsg += `\u2022 Bukti transfer Bank / m-Banking (BSI, BCA, Mandiri, BRI)
`;
      notFinMsg += `\u2022 Tangkapan layar bukti bayar QRIS / e-Wallet
`;
      notFinMsg += `\u2022 Nota kontan atau kwitansi manual pembayaran

`;
      notFinMsg += `<i>AI akan otomatis membaca nominal, kategori, dan mencatatkannya ke Kas Keuangan Command Center Anda!</i>`;
      await sendTelegramBotMessage({
        botToken,
        chatId: String(chatId),
        text: notFinMsg
      });
      return true;
    }
    const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const txType = parsedResult.type === "income" ? "income" : "expense";
    const txAmount = Math.round(Math.abs(Number(parsedResult.amount)));
    const txTitle = (parsedResult.title || (txType === "income" ? "Pemasukan Foto Telegram" : "Pengeluaran Foto Telegram")).trim();
    const txCategory = (parsedResult.category || (txType === "income" ? "Pemasukan / Donasi" : "Operasional")).trim();
    const txPaymentMethod = ["Tunai / Kas", "Bank Syariah / Transfer", "E-Wallet / QRIS"].includes(parsedResult.payment_method) ? parsedResult.payment_method : txType === "income" ? "Bank Syariah / Transfer" : "Tunai / Kas";
    const txDate = parsedResult.date && /^\d{4}-\d{2}-\d{2}$/.test(parsedResult.date) ? parsedResult.date : wib.dateStr;
    const notesParts = [];
    if (parsedResult.merchant_or_sender) {
      notesParts.push(`Pihak/Toko: ${parsedResult.merchant_or_sender}`);
    }
    if (Array.isArray(parsedResult.items) && parsedResult.items.length > 0) {
      notesParts.push(`Item: ${parsedResult.items.join(", ")}`);
    }
    if (parsedResult.notes) {
      notesParts.push(parsedResult.notes);
    }
    if (userCaption) {
      notesParts.push(`Catatan: ${userCaption}`);
    }
    notesParts.push("\u{1F4F8} Auto-Scan AI via Foto Telegram");
    const newTx = {
      id: txId,
      title: txTitle,
      amount: txAmount,
      type: txType,
      category: txCategory,
      payment_method: txPaymentMethod,
      date: txDate,
      notes: notesParts.filter(Boolean).join(" \u2022 "),
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (supabaseServerClient) {
      await supabaseServerClient.from("keuangan_transactions").upsert({
        id: newTx.id,
        title: newTx.title,
        amount: newTx.amount,
        type: newTx.type,
        category: newTx.category,
        payment_method: newTx.payment_method,
        date: newTx.date,
        notes: newTx.notes,
        created_at: newTx.created_at
      }).then(void 0, (e) => {
        console.warn("[Telegram Finance] Supabase table upsert notice:", e);
      });
      try {
        const { data: noteRow } = await supabaseServerClient.from("notes").select("id, content").eq("id", "keuangan_ledger_data_v1").maybeSingle();
        let existingTransactions = [];
        let existingPockets = [];
        let existingDebts = [];
        if (noteRow && noteRow.content) {
          try {
            const parsedLedger = JSON.parse(noteRow.content);
            if (Array.isArray(parsedLedger.transactions)) existingTransactions = parsedLedger.transactions;
            if (Array.isArray(parsedLedger.pockets)) existingPockets = parsedLedger.pockets;
            if (Array.isArray(parsedLedger.debts)) existingDebts = parsedLedger.debts;
          } catch {
          }
        }
        const updatedTransactions = [newTx, ...existingTransactions.filter((t) => t.id !== newTx.id)];
        await supabaseServerClient.from("notes").upsert({
          id: "keuangan_ledger_data_v1",
          title: "Keuangan & Kas Ledger Config",
          content: JSON.stringify({
            transactions: updatedTransactions,
            pockets: existingPockets,
            debts: existingDebts,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }),
          category: "SystemConfig",
          tags: ["system", "keuangan"],
          is_pinned: false,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (errNotes) {
        console.warn("[Telegram Finance] Note update notice:", errNotes);
      }
    }
    if (Array.isArray(inMemoryState.transactions)) {
      inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t) => t.id !== newTx.id)];
    } else {
      inMemoryState.transactions = [newTx];
    }
    persistServerState();
    const rupiahFmt = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(txAmount);
    const isExpense = txType === "expense";
    const badgeType = isExpense ? "\u{1F534} <b>PENGELUARAN KAS</b>" : "\u{1F7E2} <b>PEMASUKAN KAS</b>";
    let successReply = `\u2705 <b>CATATAN KEUANGAN TERCATAT!</b>

`;
    successReply += `\u{1F4F8} <i>Foto bukti transaksi berhasil dipindai oleh AI Vision</i>

`;
    successReply += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
    successReply += `${badgeType}
`;
    successReply += `\u{1F3F7}\uFE0F <b>Judul:</b> <b>${escapeTgHtml(txTitle)}</b>
`;
    successReply += `\u{1F4B0} <b>Nominal:</b> <b>${rupiahFmt}</b>
`;
    successReply += `\u{1F4C1} <b>Kategori:</b> ${escapeTgHtml(txCategory)}
`;
    successReply += `\u{1F4B3} <b>Metode:</b> ${escapeTgHtml(txPaymentMethod)}
`;
    successReply += `\u{1F4C5} <b>Tanggal:</b> ${escapeTgHtml(txDate)}
`;
    if (parsedResult.merchant_or_sender) {
      successReply += `\u{1F3EA} <b>Pihak/Toko:</b> ${escapeTgHtml(parsedResult.merchant_or_sender)}
`;
    }
    if (Array.isArray(parsedResult.items) && parsedResult.items.length > 0) {
      successReply += `\u{1F4E6} <b>Rincian Item:</b> <i>${escapeTgHtml(parsedResult.items.join(", "))}</i>
`;
    }
    if (userCaption) {
      successReply += `\u{1F4AC} <b>Catatan Anda:</b> <i>${escapeTgHtml(userCaption)}</i>
`;
    }
    successReply += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
    successReply += `\u2728 <i>Transaksi ini telah tersimpan dan otomatis menyinkronkan saldo kas pada Dashboard Keuangan Command Center Anda.</i>`;
    await sendTelegramBotMessage({
      botToken,
      chatId: String(chatId),
      text: successReply
    });
    return true;
  } catch (err) {
    console.error("[Telegram Finance AI Error]:", err);
    await sendTelegramBotMessage({
      botToken,
      chatId: String(chatId),
      text: `\u274C <b>Gagal Membaca Foto Bukti Transaksi:</b>
${escapeTgHtml(err?.message || "Terjadi kesalahan sistem saat memproses gambar.")}

<i>Silakan pastikan foto memiliki pencahayaan cukup dan nominal angka terlihat jelas, lalu kirimkan kembali.</i>`
    });
    return true;
  }
}
async function generateGeminiContentWithFallback(ai, params) {
  const modelsToTry = ["gemini-2.5-flash", "gemini-3.8-flash", "gemini-3.1-flash-lite"];
  let lastError = null;
  for (const model of modelsToTry) {
    try {
      console.log(`[Gemini AI] Attempting model: ${model}...`);
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: params.systemInstruction ? { systemInstruction: params.systemInstruction } : void 0
      });
      if (response && response.text) {
        console.log(`[Gemini AI] Success with model: ${model}`);
        return response.text;
      }
    } catch (err) {
      console.warn(`[Gemini AI] Model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }
  throw lastError || new Error("Model Gemini sedang mengalami lonjakan trafik. Silakan coba kembali sesaat lagi.");
}
function sanitizeGeminiHistory(rawContents) {
  const result = [];
  for (const item of rawContents) {
    const role = item.role === "model" || item.role === "assistant" ? "model" : "user";
    const text = item.parts?.[0]?.text?.trim() || "";
    if (!text) continue;
    if (result.length > 0 && result[result.length - 1].role === role) {
      result[result.length - 1].parts[0].text += "\n\n" + text;
    } else {
      result.push({ role, parts: [{ text }] });
    }
  }
  while (result.length > 0 && result[0].role !== "user") {
    result.shift();
  }
  while (result.length > 0 && result[result.length - 1].role !== "user") {
    result.pop();
  }
  return result;
}
function buildLiveCommandCenterContext() {
  const wib = getJakartaTimeInfo();
  const dateStr = wib.dateStr;
  const dayOfWeek = wib.dayOfWeek;
  const weekOfMonth = wib.weekOfMonth;
  const tomorrowDateObj = new Date(Date.now() + 24 * 3600 * 1e3);
  const tomorrowWib = getJakartaTimeInfo(tomorrowDateObj);
  const profile = inMemoryState.profile || {};
  const titleSalutation = profile.title_salutation || "Ustadz";
  const name = profile.name || "";
  const institution = profile.institution || "";
  const role = profile.role || "Pengajar / Asatidz";
  const allKajian = inMemoryState.kajian || [];
  const todayKajian = allKajian.filter(
    (k) => isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );
  const tomorrowKajian = allKajian.filter(
    (k) => isServerKajianActiveToday(k, tomorrowWib.dateStr, tomorrowWib.dayOfWeek, tomorrowWib.weekOfMonth)
  );
  const allPelajaran = inMemoryState.pelajaran || [];
  const todayPelajaran = allPelajaran.filter((p) => Number(p.hari) === Number(dayOfWeek));
  const tomorrowPelajaran = allPelajaran.filter((p) => Number(p.hari) === Number(tomorrowWib.dayOfWeek));
  const allTasks = inMemoryState.tasks || [];
  const pendingTasks = allTasks.filter((t) => {
    if (t.completed) return false;
    return t.due_date === dateStr || Boolean(t.due_date && t.due_date < dateStr) || !t.due_date && t.is_daily_routine;
  });
  const tomorrowTasks = allTasks.filter((t) => !t.completed && t.due_date === tomorrowWib.dateStr);
  const overdueTasks = allTasks.filter((t) => !t.completed && t.due_date && t.due_date < dateStr);
  const completedTodayTasks = allTasks.filter(
    (t) => t.completed && (t.due_date === dateStr || String(t.updated_at || t.created_at || "").startsWith(dateStr))
  );
  const currentMonth = dateStr.slice(0, 7);
  const txList = inMemoryState.transactions || [];
  let totalIncome = 0;
  let totalExpense = 0;
  txList.forEach((t) => {
    if (String(t.date || "").startsWith(currentMonth)) {
      if (t.type === "income") totalIncome += Number(t.amount || 0);
      else if (t.type === "expense") totalExpense += Number(t.amount || 0);
    }
  });
  const netCashflow = totalIncome - totalExpense;
  const debts = inMemoryState.debts || [];
  const pockets = inMemoryState.pockets || [];
  const mobileCards = inMemoryState.mobileCards || [];
  const goals = inMemoryState.goals || [];
  const khutbah = inMemoryState.khutbah || [];
  return {
    wib,
    tomorrowWib,
    profile: { titleSalutation, name, institution, role },
    todayKajian,
    tomorrowKajian,
    allKajian,
    todayPelajaran,
    tomorrowPelajaran,
    allPelajaran,
    pendingTasks,
    tomorrowTasks,
    overdueTasks,
    completedTodayTasks,
    finance: {
      totalIncome,
      totalExpense,
      netCashflow,
      txCount: txList.length,
      recentTransactions: txList.slice(0, 6),
      debts,
      pockets
    },
    mobileCards,
    goals,
    khutbah
  };
}
function buildFullContextPromptString(live) {
  const {
    wib,
    tomorrowWib,
    profile,
    todayKajian,
    tomorrowKajian,
    allKajian,
    todayPelajaran,
    tomorrowPelajaran,
    allPelajaran,
    pendingTasks,
    tomorrowTasks,
    overdueTasks,
    completedTodayTasks,
    finance,
    mobileCards,
    goals,
    khutbah
  } = live;
  const fmtRupiah = (val) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
  const dayNames = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const formatKajianList = (list) => {
    if (!list || list.length === 0) return "\u2022 (Tidak ada agenda kajian mudir)";
    return list.map((k) => {
      const time = k.time_session || (k.time_start ? `${k.time_start} - ${k.time_end || ""} WIB` : "Fleksibel");
      let note = "";
      if (k.notes_history && k.notes_history.length > 0) {
        const last = k.notes_history[0];
        const summary = last.materi_dibahas || last.ringkasan || last.catatan_penting || "";
        if (summary) note = ` [Sesi Lalu: "${summary}"]`;
      }
      return `\u2022 ${k.title} (${time}) | Pemateri: ${k.mudir_name} | Lokasi: ${k.location} | Kitab: ${k.kitab_rujukan || "-"}${note}`;
    }).join("\n");
  };
  const formatPelajaranList = (list) => {
    if (!list || list.length === 0) return "\u2022 (Tidak ada jadwal ta'lim/halaqah santri)";
    return list.map(
      (p) => `\u2022 [${p.jam_mulai} - ${p.jam_selesai} WIB] ${p.mata_pelajaran} (Pengajar: ${p.asatidz}, Ruang: ${p.ruang_kelas}, Kategori: ${p.kategori || "Umum"})`
    ).join("\n");
  };
  const formatTaskList = (list) => {
    if (!list || list.length === 0) return "\u2022 (Tidak ada tugas)";
    return list.map(
      (t) => `\u2022 [${(t.priority || "MED").toUpperCase()}] ${t.title}${t.due_time ? ` (Jam ${t.due_time} WIB)` : ""}${t.due_date ? ` [Tenggat: ${t.due_date}]` : ""}${t.description ? ` - ${t.description}` : ""}`
    ).join("\n");
  };
  const recentTxText = finance.recentTransactions && finance.recentTransactions.length > 0 ? finance.recentTransactions.map(
    (t) => `\u2022 [${t.date}] ${t.type === "income" ? "\u{1F7E2} +PEMASUKAN" : "\u{1F534} -PENGELUARAN"} ${fmtRupiah(t.amount)}: "${t.title}" (${t.category}, ${t.payment_method || "Kas"})`
  ).join("\n") : "\u2022 (Belum ada catatan transaksi terkini)";
  const unpaidDebts = (finance.debts || []).filter((d) => !d.is_paid && d.status !== "lunas");
  const debtsText = unpaidDebts.length > 0 ? unpaidDebts.map(
    (d) => `\u2022 [${d.type === "piutang" ? "PIUTANG (Hak Kita)" : "HUTANG (Kewajiban Kita)"}] ${fmtRupiah(d.amount)} kepada/dari ${d.person_name || d.person || d.lender_borrower || "Pihak Terkait"}: "${d.title || d.description}" (Jatuh tempo: ${d.due_date || "-"})`
  ).join("\n") : "\u2022 Alhamdulillah tidak ada tanggungan hutang/piutang aktif.";
  const pocketsText = (finance.pockets || []).length > 0 ? (finance.pockets || []).map(
    (p) => `\u2022 ${p.name || p.title}: Saldo ${fmtRupiah(p.current_balance || p.balance || 0)} (Alokasi: ${fmtRupiah(p.allocated_amount || p.target_amount || 0)})`
  ).join("\n") : "\u2022 Pos anggaran umum terpantau normal.";
  const simText = (mobileCards || []).length > 0 ? (mobileCards || []).map(
    (c, i) => `\u2022 SIM ${i + 1} (${c.label || c.provider} - ${String(c.slot_type || "").toUpperCase()}): Sisa Kuota ${c.quota_main_remaining_gb ?? "-"} GB (dari total ${c.quota_main_total_gb || "-"} GB) | Pulsa: Rp ${Number(c.pulsa_amount || 0).toLocaleString("id-ID")} | Masa Aktif Paket: ${c.package_expired_at || "-"}`
  ).join("\n") : "\u2022 SIM 1 (Indosat): Kuota 18.5 GB, Pulsa Rp 25.000, Masa aktif s.d 28 Nov 2026.\n\u2022 SIM 2 (Telkomsel): Kuota 12 GB, Pulsa Rp 50.000, Masa aktif s.d 15 Des 2026.";
  const goalsText = (goals || []).length > 0 ? (goals || []).slice(0, 5).map((g) => {
    const pct = Math.min(100, Math.round((g.current_value || 0) / (g.target_value || 1) * 100));
    return `\u2022 ${g.title}: ${g.current_value}/${g.target_value} ${g.unit || ""} (${pct}%) [${g.completed ? "\u2705 Selesai" : "\u23F3 Berjalan"}]`;
  }).join("\n") : "\u2022 Target disiplin & mutaba'ah harian aktif.";
  const khutbahText = (khutbah || []).length > 0 ? (khutbah || []).slice(0, 4).map(
    (k) => `\u2022 "${k.title}" (${k.category || "Khutbah"}, ${k.duration_minutes || 15} Menit) - ${k.key_points || k.theme || ""}`
  ).join("\n") : "\u2022 Urgensi Menuntut Ilmu Syar'i & Menjaga Niat (Khutbah Jum'at)\n\u2022 Meraih Keberkahan di Awal Hari (Kultum Subuh)\n\u2022 Menjaga Kebersihan Hati dari Penyakit Hasad (Kajian Tematik)";
  return `
DATA AKTIF & RIIL COMMAND CENTER:
- WAKTU SEKARANG: ${wib.formattedIndoDate} pukul ${wib.timeStr} WIB (Hari ke-${wib.weekOfMonth} pekan ini) \u2022 Hijriah: ${wib.formattedHijriDate}
- WAKTU BESOK: ${tomorrowWib.formattedIndoDate} (${tomorrowWib.dayName})

\u{1F464} PROFIL PENGGUNA:
- Sapaan & Nama: ${profile.titleSalutation} ${profile.name || ""}
- Peran: ${profile.role} di ${profile.institution}

\u{1F54C} JADWAL KAJIAN MUDIR (DATA RIIL):
[Hari Ini - ${wib.dayName}]:
${formatKajianList(todayKajian)}

[Besok - ${tomorrowWib.dayName}]:
${formatKajianList(tomorrowKajian)}

[Jadwal Seluruh Kajian Pekanan]:
${(allKajian || []).map((k) => `\u2022 Hari ${dayNames[k.day_of_week] || ""} (Pekan Ke-${k.week_of_month || "Tiap Pekan"}): "${k.title}" oleh ${k.mudir_name} @ ${k.location} (${k.time_start || k.time_session} WIB)`).join("\n")}

\u{1F393} JADWAL KBM & HALAQAH SANTRI (DATA RIIL):
[Hari Ini - ${wib.dayName}]:
${formatPelajaranList(todayPelajaran)}

[Besok - ${tomorrowWib.dayName}]:
${formatPelajaranList(tomorrowPelajaran)}

[Semua Jadwal KBM Santri Sepanjang Pekan]:
${(allPelajaran || []).map((p) => `\u2022 Hari ${dayNames[p.hari] || ""}: [${p.jam_mulai}-${p.jam_selesai} WIB] ${p.mata_pelajaran} (${p.asatidz}, Ruang ${p.ruang_kelas})`).join("\n")}

\u{1F4CB} TUGAS & PEKERJAAN (DATA RIIL):
[Tugas Pending / Prioritas Hari Ini]:
${formatTaskList(pendingTasks)}

[Tugas Terjadwal untuk Besok (${tomorrowWib.formattedIndoDate})]:
${formatTaskList(tomorrowTasks)}

[Tugas yang Terlambat / Overdue]:
${formatTaskList(overdueTasks)}

[Tugas yang Telah Selesai Hari Ini]:
${formatTaskList(completedTodayTasks)}

\u{1F4B0} KAS & KEUANGAN (DATA RIIL):
- Saldo Kas Bersih: ${fmtRupiah(finance.netCashflow)}
- Total Pemasukan Bulan Ini: ${fmtRupiah(finance.totalIncome)}
- Total Pengeluaran Bulan Ini: ${fmtRupiah(finance.totalExpense)}
- Transaksi Terkini:
${recentTxText}
- Catatan Hutang & Piutang:
${debtsText}
- Kantong Alokasi Anggaran:
${pocketsText}

\u{1F4F6} KARTU SIM & KUOTA INTERNET (DATA RIIL):
${simText}

\u{1F3AF} TARGET DISIPLIN & MUTABA'AH (DATA RIIL):
${goalsText}

\u{1F4DC} BANK KHUTBAH & MATERI DAKWAH (DATA RIIL):
${khutbahText}
`;
}
function buildIntelligentDataFallbackReply(userText, live, senderName) {
  const { wib, tomorrowWib, profile, todayKajian, tomorrowKajian, todayPelajaran, tomorrowPelajaran, pendingTasks, tomorrowTasks, overdueTasks, finance, mobileCards } = live;
  const lower = userText.toLowerCase();
  const salutation = profile.titleSalutation || "Ustadz";
  const name = profile.name || senderName;
  const fmtRupiah = (val) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
  if (lower.includes("besok")) {
    let out = `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation} ${name}.

`;
    out += `Berikut rincian agenda dan data Command Center yang tercatat untuk <b>Besok (${tomorrowWib.formattedIndoDate})</b>:

`;
    out += `\u{1F54C} <b>Kajian Mudir Besok:</b>
`;
    if (tomorrowKajian.length === 0) {
      out += `\u2022 Tidak ada agenda kajian mudir yang terjadwal besok.
`;
    } else {
      tomorrowKajian.forEach((k, i) => {
        const time = k.time_session || (k.time_start ? `${k.time_start} WIB` : "Fleksibel");
        out += `  ${i + 1}. <b>${k.title}</b> (${time} @ ${k.location})
     <i>Pemateri: ${k.mudir_name}</i>
`;
      });
    }
    out += `
`;
    out += `\u{1F393} <b>Jadwal KBM Santri Besok:</b>
`;
    if (tomorrowPelajaran.length === 0) {
      out += `\u2022 Tidak ada jadwal pelajaran/halaqah khusus santri besok.
`;
    } else {
      tomorrowPelajaran.forEach((p, i) => {
        out += `  ${i + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] <b>${p.mata_pelajaran}</b>
     <i>Pengajar: ${p.asatidz} \u2022 Ruang: ${p.ruang_kelas}</i>
`;
      });
    }
    out += `
`;
    out += `\u{1F4CB} <b>Tugas & Amanah Terjadwal Besok:</b>
`;
    if (tomorrowTasks.length === 0) {
      out += `\u2022 Belum ada catatan tugas khusus untuk besok. Luang dan terpantau aman.
`;
    } else {
      tomorrowTasks.forEach((t, i) => {
        out += `  ${i + 1}. <b>${t.title}</b>${t.due_time ? ` (${t.due_time} WIB)` : ""}
`;
      });
    }
    out += `
<i>Semoga Allah mudahkan seluruh agenda dakwah dan amanah Anda besok. Ada tugas atau hal lain yang ingin dicatatkan?</i>`;
    return out;
  }
  if (lower.includes("kuota") || lower.includes("pulsa") || lower.includes("sim") || lower.includes("kartu") || lower.includes("internet")) {
    let out = `Assalamu'alaikum ${salutation} ${name}, berikut status konektivitas dan kartu SIM Command Center Anda:

`;
    if (mobileCards.length > 0) {
      mobileCards.forEach((c, i) => {
        out += `\u{1F4F6} <b>SIM ${i + 1} (${c.label || c.provider}):</b>
`;
        out += `\u2022 Sisa Kuota Utama: <b>${c.quota_main_remaining_gb ?? "-"} GB</b> / ${c.quota_main_total_gb || "-"} GB
`;
        out += `\u2022 Sisa Pulsa: <b>Rp ${Number(c.pulsa_amount || 0).toLocaleString("id-ID")}</b>
`;
        out += `\u2022 Masa Aktif: <code>${c.package_expired_at || "-"}</code>

`;
      });
    } else {
      out += `\u{1F4F6} <b>Status SIM 1 & SIM 2:</b>
`;
      out += `\u2022 SIM 1 (Indosat): Kuota 18.5 GB, Pulsa Rp 25.000, Aktif s.d 28 Nov 2026.
`;
      out += `\u2022 SIM 2 (Telkomsel): Kuota 12 GB, Pulsa Rp 50.000, Aktif s.d 15 Des 2026.

`;
    }
    out += `<i>Semua data kartu SIM ini selalu otomatis diperbarui bila ada SMS operator masuk.</i>`;
    return out;
  }
  if (lower.includes("uang") || lower.includes("kas") || lower.includes("saldo") || lower.includes("keuangan") || lower.includes("utang") || lower.includes("piutang")) {
    let out = `Assalamu'alaikum ${salutation} ${name}, berikut posisi keuangan riil Command Center Anda:

`;
    out += `\u{1F4B0} <b>Ringkasan Kas Bulan Ini:</b>
`;
    out += `\u2022 Arus Kas Bersih: <b>${fmtRupiah(finance.netCashflow)}</b>
`;
    out += `\u2022 Total Pemasukan: \u{1F7E2} +${fmtRupiah(finance.totalIncome)}
`;
    out += `\u2022 Total Pengeluaran: \u{1F534} -${fmtRupiah(finance.totalExpense)}

`;
    const unpaidDebts = (finance.debts || []).filter((d) => !d.is_paid && d.status !== "lunas");
    if (unpaidDebts.length > 0) {
      out += `\u26A0\uFE0F <b>Catatan Hutang & Piutang Aktif:</b>
`;
      unpaidDebts.forEach((d, i) => {
        out += `  ${i + 1}. [${d.type === "piutang" ? "Piutang" : "Hutang"}] <b>${fmtRupiah(d.amount)}</b> - ${d.person_name || d.person || ""} (<i>${d.title || ""}</i>)
`;
      });
      out += `
`;
    } else {
      out += `\u2705 <i>Alhamdulillah tidak ada tanggungan hutang/piutang yang belum selesai.</i>

`;
    }
    if (finance.recentTransactions && finance.recentTransactions.length > 0) {
      out += `\u{1F552} <b>Transaksi Terakhir:</b>
`;
      finance.recentTransactions.slice(0, 3).forEach((t, i) => {
        out += `  ${i + 1}. ${t.type === "income" ? "\u{1F7E2}" : "\u{1F534}"} <b>${t.title}</b> (${fmtRupiah(t.amount)})
`;
      });
    }
    return out;
  }
  if (lower.includes("kajian") || lower.includes("mudir")) {
    let out = `Assalamu'alaikum ${salutation} ${name}.

`;
    out += `\u{1F54C} <b>Kajian Hari Ini (${wib.dayName}, ${wib.formattedIndoDate}):</b>
`;
    if (todayKajian.length === 0) {
      out += `\u2022 Tidak ada agenda kajian mudir terjadwal hari ini.
`;
    } else {
      todayKajian.forEach((k, i) => {
        out += `  ${i + 1}. <b>${k.title}</b> (${k.time_start || k.time_session} WIB @ ${k.location})
     <i>Pemateri: ${k.mudir_name} \u2022 Kitab: ${k.kitab_rujukan || "-"}</i>
`;
      });
    }
    out += `
\u{1F54C} <b>Kajian Besok (${tomorrowWib.dayName}):</b>
`;
    if (tomorrowKajian.length === 0) {
      out += `\u2022 Tidak ada kajian mudir besok.
`;
    } else {
      tomorrowKajian.forEach((k, i) => {
        out += `  ${i + 1}. <b>${k.title}</b> (${k.time_start || k.time_session} WIB @ ${k.location})
     <i>Pemateri: ${k.mudir_name}</i>
`;
      });
    }
    return out;
  }
  if (lower.includes("tugas") || lower.includes("task") || lower.includes("kerjaan") || lower.includes("amanah")) {
    let out = `Assalamu'alaikum ${salutation} ${name}.

`;
    out += `\u{1F4CB} <b>Tugas & Amanah Tertunda (${pendingTasks.length} Task):</b>
`;
    if (pendingTasks.length === 0) {
      out += `\u2022 Alhamdulillah semua tugas hari ini telah selesai!
`;
    } else {
      pendingTasks.forEach((t, i) => {
        const isUrgent = t.priority === "urgent" || t.priority === "high";
        out += `  ${i + 1}. ${isUrgent ? "\u{1F534}" : "\u{1F7E1}"} <b>${t.title}</b>${t.due_time ? ` (${t.due_time} WIB)` : ""}
`;
      });
    }
    if (overdueTasks.length > 0) {
      out += `
\u26A0\uFE0F <i>Catatan: Ada ${overdueTasks.length} tugas yang telah melewati tanggal tenggat awal.</i>
`;
    }
    return out;
  }
  return `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation} ${name}.

Alhamdulillah saya mendampingi Anda di Command Center. Hari ini (${wib.formattedIndoDate}), sistem mencatat:
\u2022 \u{1F54C} <b>Kajian Mudir:</b> ${todayKajian.length} agenda
\u2022 \u{1F393} <b>Jadwal KBM Santri:</b> ${todayPelajaran.length} sesi ta'lim
\u2022 \u{1F4CB} <b>Tugas Aktif:</b> ${pendingTasks.length} tugas pending
\u2022 \u{1F4B0} <b>Saldo Kas Bersih:</b> ${fmtRupiah(finance.netCashflow)}

Silakan sampaikan apa yang ingin didiskusikan, dikonsultasikan, atau dicatatkan. Saya siap membantu kapan saja!`;
}
var telegramChatSessions = /* @__PURE__ */ new Map();
async function generateTelegramConversationalReply(userText, senderName, sessionKey = "global") {
  const history = telegramChatSessions.get(sessionKey) || [];
  const live = buildLiveCommandCenterContext();
  const { profile, wib, tomorrowWib } = live;
  const dataDossier = buildFullContextPromptString(live);
  const systemInstruction = `Anda adalah "Asisten AI Eksekutif Command Center" pribadi yang mendampingi ${profile.titleSalutation} ${profile.name || senderName} (${profile.role} di ${profile.institution}).

PRINSIP PERCAKAPAN:
1. BENAR-BENAR BISA DIAJAK NGOBROL BEBAS & NATURAL:
   - Bersikaplah komunikatif, luwes, bijak, hangat, dan solutif layaknya asisten pribadi sekaligus rekan diskusi syar'i terpercaya.
   - User bebas mengajak ngobrol apa saja tanpa batasan: konsultasi materi kajian/khutbah/kultum, nasehat tazkiyatun nufus saat merasa lelah mengajar, brainstorming kurikulum santri, faedah hadits dan fiqih, hingga ngobrol santai sehari-hari.
2. ADAB & BAHASA ISLAMI:
   - Gunakan Bahasa Indonesia yang baik, santun, hangat, dan tidak kaku robotik.
   - Jawab salam bila disapa salam ("Wa'alaikumussalam Warahmatullahi Wabarakatuh...").
   - Panggil user secara hormat ("${profile.titleSalutation}").
   - Sisipkan doa kebaikan dan keberkahan ("Baarakallahu fiik", "Semoga Allah beri kelancaran", dll).
3. MENJAWAB WAJIB SESUAI DATA RIIL COMMAND CENTER:
   - Apabila user bertanya tentang jadwal kajian (hari ini, besok, atau pekanan), jadwal santri/KBM, tugas/pekerjaan, kas keuangan, saldo, transaksi, utang-piutang, kartu SIM & sisa kuota GB / pulsa, target mutaba'ah, atau naskah khutbah:
     ANDA WAJIB MENJAWAB PERSIS SESUAI DATA RIIL BERIKUT:
${dataDossier}
   - JANGAN MENGARANG ATAU MENJAWAB KOSONG/UMUM JIKA DATANYA ADA DI ATAS!
   - Bila user bertanya "besok ada apa aja?" atau sejenisnya: jelaskan secara terstruktur agenda kajian besok, jadwal santri besok, dan tugas besok dari data di atas.
4. EKSEKUSI PENCATATAN OTOMATIS SAAT NGOBROL:
   - Jika dalam obrolan user meminta mencatat atau menambahkan tugas (contoh: "tolong catatkan tugas besok beli spidol" atau "ingatkan saya besok hubungi wali santri"), di AKHIR respons Anda sertakan tag aksi:
     <!--ACTION:{"action":"create_task","title":"...","due_date":"YYYY-MM-DD","priority":"medium"}-->
   - Jika dalam obrolan user meminta mencatat pengeluaran atau pemasukan kas (contoh: "catat pengeluaran tadi 35000 beli makan siang"), di AKHIR respons sertakan tag:
     <!--ACTION:{"action":"create_expense","title":"...","amount":35000,"category":"Operasional"}-->
     atau untuk pemasukan:
     <!--ACTION:{"action":"create_income","title":"...","amount":500000,"category":"Infaq"}-->
   - Sampaikan konfirmasi ramah dalam obrolan bahwa data tersebut telah langsung dicatatkan ke sistem Command Center.
5. FORMAT JAWABAN:
   - Gunakan format yang rapi dan terstruktur (bullet points atau paragraf terpisah) agar nyaman dibaca di layar HP Telegram.`;
  let replyText = "";
  const ai = getGenAIClient();
  if (ai) {
    try {
      const rawContents = [];
      for (const h of history.slice(-8)) {
        rawContents.push({
          role: h.role,
          parts: [{ text: h.content }]
        });
      }
      rawContents.push({
        role: "user",
        parts: [{ text: userText }]
      });
      const contents = sanitizeGeminiHistory(rawContents);
      const rawAiText = await generateGeminiContentWithFallback(ai, {
        contents,
        systemInstruction
      });
      replyText = rawAiText;
      const actionMatch = rawAiText.match(/<!--ACTION:([\s\S]*?)-->/);
      if (actionMatch && actionMatch[1]) {
        try {
          const actionObj = JSON.parse(actionMatch[1].trim());
          if (actionObj.action === "create_task" && actionObj.title) {
            const isTomorrow = userText.toLowerCase().includes("besok");
            const targetDue = actionObj.due_date || (isTomorrow ? tomorrowWib.dateStr : wib.dateStr);
            const newTask = {
              id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title: actionObj.title.trim(),
              completed: false,
              priority: actionObj.priority || "medium",
              due_date: targetDue,
              is_daily_routine: false,
              category: actionObj.category || "umum",
              notes: "Dibuat otomatis via percakapan AI",
              created_at: (/* @__PURE__ */ new Date()).toISOString()
            };
            inMemoryState.tasks = [newTask, ...inMemoryState.tasks || []];
            persistServerState();
            if (supabaseServerClient) {
              supabaseServerClient.from("tasks").upsert([newTask]).then(void 0, () => {
              });
            }
          }
          if ((actionObj.action === "create_expense" || actionObj.action === "create_income") && actionObj.amount) {
            const isExpense = actionObj.action === "create_expense";
            const numAmount = Math.abs(Number(actionObj.amount));
            const newTx = {
              id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title: actionObj.title || (isExpense ? "Pengeluaran via AI Chat" : "Pemasukan via AI Chat"),
              amount: numAmount,
              type: isExpense ? "expense" : "income",
              category: actionObj.category || "Operasional",
              payment_method: actionObj.payment_method || "Kas / Tunai",
              date: actionObj.date || wib.dateStr,
              notes: "Dicatat otomatis via percakapan AI Telegram",
              created_at: (/* @__PURE__ */ new Date()).toISOString()
            };
            if (Array.isArray(inMemoryState.transactions)) {
              inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t) => t.id !== newTx.id)];
            } else {
              inMemoryState.transactions = [newTx];
            }
            persistServerState();
            if (supabaseServerClient) {
              supabaseServerClient.from("keuangan_transactions").upsert([newTx]).then(void 0, () => {
              });
            }
          }
        } catch (e) {
          console.warn("[AI Action Parse Warning]:", e);
        }
        replyText = rawAiText.replace(/<!--ACTION:[\s\S]*?-->/g, "").trim();
      }
    } catch (aiErr) {
      console.error("[Conversational AI Error]:", aiErr);
    }
  }
  if (!replyText) {
    replyText = buildIntelligentDataFallbackReply(userText, live, senderName);
  }
  history.push({ role: "user", content: userText });
  history.push({ role: "model", content: replyText });
  if (history.length > 12) {
    history.splice(0, history.length - 12);
  }
  telegramChatSessions.set(sessionKey, history);
  return replyText;
}
async function handleTelegramConversationalAI(userText, botToken, chatId, senderName) {
  sendTelegramChatAction(botToken, chatId, "typing").catch(() => {
  });
  const replyText = await generateTelegramConversationalReply(userText, senderName, String(chatId));
  const formattedHtml = formatGeminiForTelegram(replyText);
  await sendTelegramBotMessage({
    botToken,
    chatId: String(chatId),
    text: formattedHtml,
    parseMode: "HTML"
  });
}
async function processIncomingTelegramMessage(message) {
  try {
    if (!message) return;
    const chatId = message.chat?.id;
    const hasPhoto = Array.isArray(message.photo) && message.photo.length > 0 || Boolean(message.document && message.document.mime_type?.startsWith("image/"));
    const rawText = (message.text || message.caption || "").trim();
    const senderName = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ") || message.chat?.title || "Pengguna";
    const senderUsername = message.from?.username ? `@${message.from.username}` : "";
    if (!chatId || !rawText && !hasPhoto) return;
    console.log(`[Telegram Webhook] Received message from ${senderName} (${chatId}): ${hasPhoto ? "[Foto]" : `"${rawText}"`}`);
    const incomingLog = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      direction: "incoming",
      chatId: String(chatId),
      senderName: senderName + (senderUsername ? ` (${senderUsername})` : ""),
      commandOrText: hasPhoto ? rawText ? `[Foto Bukti Transaksi] ${rawText}` : "[Foto Bukti Transaksi]" : rawText,
      status: "success"
    };
    inMemoryState.telegramLogs = [incomingLog, ...inMemoryState.telegramLogs || []].slice(0, 60);
    persistServerState();
    const cfg = inMemoryState.telegramConfig;
    if (!cfg.allowAllUsers && cfg.chatId && String(chatId) !== String(cfg.chatId)) {
      const unauthorizedReply = `\u26D4 <b>AKSES BELUM DIIZINKAN</b>

Bot Command Center ini dikonfigurasi dalam mode privat dan hanya melayani Chat ID yang terdaftar.

\u{1F194} <b>Chat ID Anda:</b> <code>${chatId}</code>
\u{1F464} <b>Nama:</b> ${escapeTgHtml(senderName)}

\u{1F4A1} <i>Silakan masukkan Chat ID di atas ke menu <b>Pengaturan &gt; Telegram Bot</b> pada aplikasi Command Center untuk mengaktifkan akses Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: unauthorizedReply
      });
      return;
    }
    await refreshServerStateFromSupabase();
    if (hasPhoto) {
      await handleTelegramPhotoFinance(message, cfg.botToken, chatId, senderName);
      return;
    }
    const wib = getJakartaTimeInfo();
    const lower = rawText.toLowerCase();
    const parsed = parseServerIntent(rawText);
    const targetWib = getJakartaTimeInfo(new Date(parsed.targetDateStr));
    if (parsed.intent === "bantuan") {
      const reply = buildTelegramHelpReply(inMemoryState.profile);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (parsed.intent === "tugas") {
      const reply = buildTelegramTasksReply(inMemoryState.tasks, parsed.targetDateStr, targetWib.formattedIndoDate, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (parsed.intent === "kajian") {
      const reply = buildTelegramKajianReply(inMemoryState.kajian, targetWib, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (parsed.intent === "pelajaran") {
      const reply = buildTelegramPelajaranReply(inMemoryState.pelajaran, targetWib, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (parsed.intent === "target") {
      const reply = buildTelegramGoalsReply(inMemoryState.goals);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (parsed.intent === "briefing") {
      const reply = buildTelegramBriefingReply({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime: targetWib
      });
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (lower.startsWith("/khutbah") || lower.startsWith("/dakwah") || lower.startsWith("/kultum")) {
      const khMsg = `\u{1F4DC} <b>BANK KHUTBAH & MATERI DAKWAH</b>

Koleksi naskah khutbah & materi dakwah Anda:
\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

1. <b>Urgensi Menuntut Ilmu Syar'i & Menjaga Niat</b>
   \u{1F3F7}\uFE0F <i>Khutbah Jum'at (15 Menit)</i> \u2022 Tema: Adab & Aqidah

2. <b>Meraih Keberkahan di Awal Hari</b>
   \u{1F3F7}\uFE0F <i>Kultum Subuh (7 Menit)</i> \u2022 Tema: Tazkiyatun Nufus

3. <b>Menjaga Kebersihan Hati dari Penyakit Hasad</b>
   \u{1F3F7}\uFE0F <i>Kajian Tematik (25 Menit)</i> \u2022 Tema: Akhlak & Hati

\u{1F4A1} <i>Buka menu <b>Khutbah & Dakwah</b> di Command Center untuk Mode Mimbar (Teleprompter) dan Generator AI.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: khMsg
      });
      return;
    }
    if (parsed.intent === "keuangan" || lower.startsWith("/keuangan") || lower.startsWith("/kas")) {
      const reply = buildTelegramKeuanganSummaryReply(inMemoryState.transactions || [], wib);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (lower.startsWith("/keluar ") || lower.startsWith("/pengeluaran ") || lower.startsWith("/bayar ")) {
      const parts = rawText.split(/\s+/);
      const amountRaw = parts[1]?.replace(/[^\d]/g, "");
      const amountNum = parseInt(amountRaw || "0", 10);
      const desc = parts.slice(2).join(" ").trim() || "Pengeluaran Manual Telegram";
      if (!amountNum || amountNum <= 0) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u26A0\uFE0F <b>Format Pengeluaran Kurang Tepat</b>

Contoh format yang benar:
<code>/keluar 45000 Makan siang santri</code>
atau kirim langsung <b>foto struk/nota belanja</b> Anda.`
        });
        return;
      }
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newTx = {
        id: txId,
        title: desc,
        amount: amountNum,
        type: "expense",
        category: "Operasional",
        payment_method: "Tunai / Kas",
        date: wib.dateStr,
        notes: "Dicatat via Telegram Bot Manual",
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (supabaseServerClient) {
        supabaseServerClient.from("keuangan_transactions").upsert(newTx).then(void 0, () => {
        });
        try {
          const { data: noteRow } = await supabaseServerClient.from("notes").select("id, content").eq("id", "keuangan_ledger_data_v1").maybeSingle();
          let parsedTx = [];
          let parsedPockets = [];
          let parsedDebts = [];
          if (noteRow?.content) {
            try {
              const p = JSON.parse(noteRow.content);
              if (Array.isArray(p.transactions)) parsedTx = p.transactions;
              if (Array.isArray(p.pockets)) parsedPockets = p.pockets;
              if (Array.isArray(p.debts)) parsedDebts = p.debts;
            } catch {
            }
          }
          await supabaseServerClient.from("notes").upsert({
            id: "keuangan_ledger_data_v1",
            title: "Keuangan & Kas Ledger Config",
            content: JSON.stringify({
              transactions: [newTx, ...parsedTx.filter((t) => t.id !== newTx.id)],
              pockets: parsedPockets,
              debts: parsedDebts,
              updated_at: (/* @__PURE__ */ new Date()).toISOString()
            }),
            category: "SystemConfig",
            tags: ["system", "keuangan"],
            is_pinned: false,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch {
        }
      }
      if (Array.isArray(inMemoryState.transactions)) {
        inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t) => t.id !== newTx.id)];
      } else {
        inMemoryState.transactions = [newTx];
      }
      persistServerState();
      const fmt = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amountNum);
      const reply = `\u2705 <b>PENGELUARAN TERCATAT!</b>

\u{1F534} <b>Nominal:</b> <b>${fmt}</b>
\u{1F3F7}\uFE0F <b>Keterangan:</b> ${escapeTgHtml(desc)}
\u{1F4C5} <b>Tanggal:</b> ${wib.formattedIndoDate}

\u2728 <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (lower.startsWith("/masuk ") || lower.startsWith("/pemasukan ") || lower.startsWith("/donasi ")) {
      const parts = rawText.split(/\s+/);
      const amountRaw = parts[1]?.replace(/[^\d]/g, "");
      const amountNum = parseInt(amountRaw || "0", 10);
      const desc = parts.slice(2).join(" ").trim() || "Pemasukan Manual Telegram";
      if (!amountNum || amountNum <= 0) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u26A0\uFE0F <b>Format Pemasukan Kurang Tepat</b>

Contoh format yang benar:
<code>/masuk 500000 Infaq operasional</code>
atau kirim langsung <b>foto bukti transfer bank</b> Anda.`
        });
        return;
      }
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newTx = {
        id: txId,
        title: desc,
        amount: amountNum,
        type: "income",
        category: "Pemasukan / Donasi",
        payment_method: "Bank Syariah / Transfer",
        date: wib.dateStr,
        notes: "Dicatat via Telegram Bot Manual",
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (supabaseServerClient) {
        supabaseServerClient.from("keuangan_transactions").upsert(newTx).then(void 0, () => {
        });
        try {
          const { data: noteRow } = await supabaseServerClient.from("notes").select("id, content").eq("id", "keuangan_ledger_data_v1").maybeSingle();
          let parsedTx = [];
          let parsedPockets = [];
          let parsedDebts = [];
          if (noteRow?.content) {
            try {
              const p = JSON.parse(noteRow.content);
              if (Array.isArray(p.transactions)) parsedTx = p.transactions;
              if (Array.isArray(p.pockets)) parsedPockets = p.pockets;
              if (Array.isArray(p.debts)) parsedDebts = p.debts;
            } catch {
            }
          }
          await supabaseServerClient.from("notes").upsert({
            id: "keuangan_ledger_data_v1",
            title: "Keuangan & Kas Ledger Config",
            content: JSON.stringify({
              transactions: [newTx, ...parsedTx.filter((t) => t.id !== newTx.id)],
              pockets: parsedPockets,
              debts: parsedDebts,
              updated_at: (/* @__PURE__ */ new Date()).toISOString()
            }),
            category: "SystemConfig",
            tags: ["system", "keuangan"],
            is_pinned: false,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          });
        } catch {
        }
      }
      if (Array.isArray(inMemoryState.transactions)) {
        inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t) => t.id !== newTx.id)];
      } else {
        inMemoryState.transactions = [newTx];
      }
      persistServerState();
      const fmt = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amountNum);
      const reply = `\u2705 <b>PEMASUKAN TERCATAT!</b>

\u{1F7E2} <b>Nominal:</b> <b>${fmt}</b>
\u{1F3F7}\uFE0F <b>Keterangan:</b> ${escapeTgHtml(desc)}
\u{1F4C5} <b>Tanggal:</b> ${wib.formattedIndoDate}

\u2728 <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (lower.startsWith("/tambah ") || lower.startsWith("/task ") || lower.startsWith("/add ")) {
      const taskTitle = rawText.replace(/^(\/tambah|\/task|\/add)\s+/i, "").trim();
      if (!taskTitle) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u26A0\uFE0F Format salah. Gunakan: <code>/tambah &lt;judul tugas&gt;</code>
Contoh: <code>/tambah Siapkan materi tajwid santri</code>`
        });
        return;
      }
      const newTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: taskTitle,
        completed: false,
        priority: "medium",
        due_date: wib.dateStr,
        is_daily_routine: false,
        category: "umum",
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      inMemoryState.tasks = [newTask, ...inMemoryState.tasks || []];
      persistServerState();
      if (supabaseServerClient) {
        try {
          await supabaseServerClient.from("tasks").upsert([newTask]);
        } catch (dbErr) {
          console.warn("[Telegram Task Insert Warning]:", dbErr);
        }
      }
      const reply = `\u2705 <b>TUGAS BERHASIL DITAMBAHKAN!</b>

\u{1F4CC} <b>Judul:</b> ${escapeTgHtml(taskTitle)}
\u{1F4C5} <b>Tenggat:</b> Hari Ini (${wib.formattedIndoDate})
\u26A1 <b>Prioritas:</b> Sedang (Medium)

<i>Tugas telah tersinkronisasi ke aplikasi Command Center.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply
      });
      return;
    }
    if (lower.startsWith("/kirimwa") || lower.startsWith("/wa ") || lower === "/wa" || lower.startsWith("kirim wa") || lower.startsWith("kirim pesan wa")) {
      let targetRecipient = inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE;
      let waMessage = "";
      let cleaned = rawText.replace(/^(\/kirimwa|\/wa|kirim\s+pesan\s+wa|kirim\s+wa)\s*/i, "").trim();
      if (cleaned.includes("|")) {
        const parts = cleaned.split("|");
        const possibleTarget = parts[0].trim();
        const possibleMsg = parts.slice(1).join("|").trim();
        if (possibleTarget && possibleMsg) {
          targetRecipient = possibleTarget;
          waMessage = possibleMsg;
        } else {
          waMessage = cleaned.replace(/^\|\s*/, "").trim();
        }
      } else if (cleaned.toLowerCase().startsWith("ke ")) {
        const afterKe = cleaned.slice(3).trim();
        const colonIdx = afterKe.indexOf(":");
        if (colonIdx !== -1) {
          targetRecipient = afterKe.slice(0, colonIdx).trim();
          waMessage = afterKe.slice(colonIdx + 1).trim();
        } else {
          const firstSpace = afterKe.indexOf(" ");
          if (firstSpace !== -1) {
            targetRecipient = afterKe.slice(0, firstSpace).trim();
            waMessage = afterKe.slice(firstSpace + 1).trim();
          } else {
            waMessage = afterKe;
          }
        }
      } else if (cleaned.startsWith(":")) {
        waMessage = cleaned.slice(1).trim();
      } else {
        const words = cleaned.split(/\s+/);
        if (words.length > 1 && (words[0].startsWith("62") || words[0].startsWith("08") || words[0].includes("@g.us") || words[0].includes("-"))) {
          targetRecipient = words[0];
          waMessage = words.slice(1).join(" ").trim();
        } else {
          waMessage = cleaned;
        }
      }
      if (!waMessage) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u26A0\uFE0F <b>PANDUAN KIRIM PESAN WHATSAPP:</b>

Anda dapat mengirim pesan WhatsApp ke nomor pribadi atau grup langsung dari bot ini!

\u{1F4CC} <b>Pilihan Format:</b>
1. <code>/kirimwa &lt;pesan&gt;</code>
   <i>(Kirim ke kontak/grup WhatsApp default Anda)</i>

2. <code>/kirimwa [nomor/ID grup] | &lt;pesan&gt;</code>
   <i>(Kirim ke tujuan spesifik)</i>

3. <code>kirim wa ke 62822xxxx: &lt;pesan&gt;</code>

\u{1F4A1} <b>Contoh:</b>
<code>/kirimwa Pengingat: Kajian Ba'da Maghrib bertempat di Masjid Fathurrahman</code>`
        });
        return;
      }
      const formattedTarget = formatWhatsAppPhoneNumber(targetRecipient);
      const waResult = await executeServerWADispatch({
        phone: formattedTarget,
        message: waMessage,
        config: inMemoryState.gatewayConfig,
        category: "Telegram-Bridged WA"
      });
      if (waResult.success) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u2705 <b>PESAN WHATSAPP BERHASIL DIKIRIM!</b>

\u{1F4F1} <b>Tujuan:</b> <code>${formattedTarget}</code>
\u{1F4DD} <b>Isi Pesan:</b>
<i>"${escapeTgHtml(waMessage)}"</i>

\u26A1 <i>Status: Terkirim via ${inMemoryState.gatewayConfig.provider || "Fonnte"} Gateway</i>`
        });
      } else {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `\u274C <b>GAGAL MENGIRIM PESAN WHATSAPP</b>

\u{1F4F1} <b>Tujuan:</b> <code>${formattedTarget}</code>
\u26A0\uFE0F <b>Penyebab:</b> ${escapeTgHtml(waResult.message || "Kesalahan gateway")}

<i>Periksa API Key WhatsApp Gateway dan koneksi nomor Fonnte Anda.</i>`
        });
      }
      return;
    }
    const isCellularMessage = lower.startsWith("/kuota") || lower.startsWith("/pulsa") || lower.startsWith("/sim") || lower.startsWith("kuota ") || lower.startsWith("pulsa ") || lower.includes("sisa kuota") || lower.includes("sisa pulsa") || lower.includes("pulsa anda") || lower.includes("freedom internet") || lower.includes("yang bikin kumat") || lower.includes("internetmax") || lower.includes("xtra combo");
    if (isCellularMessage) {
      let simSlotParam;
      if (lower.startsWith("/sim1") || lower.startsWith("sim1") || lower.includes("sim 1")) simSlotParam = "slot_1";
      else if (lower.startsWith("/sim2") || lower.startsWith("sim2") || lower.includes("sim 2")) simSlotParam = "slot_2";
      const webhookRes = await handleIncomingCellularSmsWebhook({
        sender: senderUsername || senderName || "Telegram",
        message: rawText,
        sim_slot: simSlotParam
      });
      if (webhookRes.success && webhookRes.didUpdate) {
        const c = webhookRes.updatedCard;
        const tgReply = `\u{1F4F6} <b>SINKRONISASI KARTU SIM BERHASIL!</b>

\u{1F4CC} <b>Kartu:</b> ${escapeTgHtml(c.label)}
\u{1F3E2} <b>Provider:</b> <code>${c.provider}</code> (${String(c.slot_type).toUpperCase()})
\u{1F310} <b>Sisa Kuota:</b> <b>${c.quota_main_remaining_gb} GB</b> / ${c.quota_main_total_gb || 0} GB
\u{1F4B0} <b>Sisa Pulsa:</b> <b>Rp ${Number(c.pulsa_amount || 0).toLocaleString("id-ID")}</b>
\u{1F4C5} <b>Masa Aktif Paket:</b> <code>${c.package_expired_at || "-"}</code>
\u{1F552} <b>Waktu Update:</b> <code>${wib.timeStr} WIB</code>

\u2705 <i>Data kartu telah disinkronkan secara realtime ke Command Center & Supabase Cloud!</i>`;
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: tgReply
        });
        return;
      }
    }
    await handleTelegramConversationalAI(rawText, cfg.botToken, chatId, senderName);
  } catch (err) {
    console.error("[Telegram Processor Error]:", err);
  }
}
app.post("/api/telegram/webhook", async (req, res) => {
  res.status(200).json({ ok: true });
  try {
    const update = req.body;
    if (!update) return;
    const message = update.message || update.channel_post || update.edited_message;
    if (message) {
      await processIncomingTelegramMessage(message);
    }
  } catch (err) {
    console.error("[Telegram Webhook Error]:", err);
  }
});
var isTelegramPollingActive = false;
var lastTelegramUpdateId = 0;
async function startTelegramLongPolling() {
  if (isTelegramPollingActive) return;
  const token = (inMemoryState.telegramConfig.botToken || DEFAULT_TELEGRAM_TOKEN || "").trim();
  if (!token) return;
  isTelegramPollingActive = true;
  console.log("[Telegram Polling Engine] Active and listening for incoming messages...");
  try {
    const delRes = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`);
    const delData = await delRes.json();
    if (delData.ok) {
      inMemoryState.telegramConfig.webhookActive = false;
      console.log("[Telegram Polling Engine] Confirmed: webhook cleared for polling mode.");
    }
  } catch (e) {
  }
  (async () => {
    while (isTelegramPollingActive) {
      try {
        const currentToken = (inMemoryState.telegramConfig.botToken || DEFAULT_TELEGRAM_TOKEN || "").trim();
        if (!currentToken || !inMemoryState.telegramConfig.enabled) {
          await new Promise((r) => setTimeout(r, 4e3));
          continue;
        }
        const pollUrl = `https://api.telegram.org/bot${currentToken}/getUpdates?offset=${lastTelegramUpdateId ? lastTelegramUpdateId + 1 : 0}&timeout=15&limit=25`;
        const res = await fetch(pollUrl);
        if (!res.ok) {
          if (res.status === 409) {
            await fetch(`https://api.telegram.org/bot${currentToken}/deleteWebhook`).catch(() => {
            });
          }
          await new Promise((r) => setTimeout(r, 3e3));
          continue;
        }
        const data = await res.json();
        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            lastTelegramUpdateId = Math.max(lastTelegramUpdateId, update.update_id);
            const msg = update.message || update.channel_post || update.edited_message;
            if (msg) {
              processIncomingTelegramMessage(msg).catch((err) => {
                console.error("[Telegram Polling] Error handling message:", err);
              });
            }
          }
        }
      } catch (pollErr) {
        await new Promise((r) => setTimeout(r, 2e3));
      }
    }
  })();
}
app.post("/api/telegram/start-polling", async (_req, res) => {
  try {
    startTelegramLongPolling();
    return res.json({ success: true, message: "Telegram Long Polling engine telah diaktifkan!" });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/telegram/config", (_req, res) => {
  return res.json({
    success: true,
    config: inMemoryState.telegramConfig,
    logs: inMemoryState.telegramLogs || []
  });
});
app.post("/api/telegram/config", async (req, res) => {
  try {
    const newConfig = req.body;
    inMemoryState.telegramConfig = {
      ...inMemoryState.telegramConfig,
      ...newConfig,
      lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    persistServerState();
    if (supabaseServerClient) {
      try {
        await supabaseServerClient.from("notes").upsert({
          id: "telegram_bot_global_config",
          title: "Telegram Bot Global System Settings",
          content: JSON.stringify(inMemoryState.telegramConfig),
          category: "SystemConfig",
          tags: ["system", "telegram_bot", "config"],
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch (e) {
        console.warn("Notice saving Telegram config to Supabase:", e);
      }
    }
    return res.json({
      success: true,
      message: "Konfigurasi Telegram Bot berhasil disimpan & disinkronkan ke server daemon!",
      config: inMemoryState.telegramConfig
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/telegram/bot-me", async (req, res) => {
  try {
    const token = (req.query.token || inMemoryState.telegramConfig.botToken || "").trim();
    if (!token) return res.status(400).json({ success: false, message: "Bot Token belum diisi" });
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data = await tgRes.json();
    return res.json({
      success: data.ok,
      data: data.result,
      message: data.ok ? `Terhubung dengan @${data.result.username || data.result.first_name}` : data.description || "Gagal memverifikasi token bot"
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Gagal menghubungi Telegram API: " + err?.message });
  }
});
app.post("/api/telegram/test-send", async (req, res) => {
  try {
    const { message, token, chatId } = req.body;
    const targetToken = (token || inMemoryState.telegramConfig.botToken || "").trim();
    const targetChatId = (chatId || inMemoryState.telegramConfig.chatId || "").trim();
    const wib = getJakartaTimeInfo();
    const text = message || `\u{1F514} <b>TES KONEKSI TELEGRAM BOT COMMAND CENTER</b>

Alhamdulillah, bot Telegram berhasil terhubung dengan server Command Center Eksekutif!

\u{1F4C5} Waktu Server: <code>${wib.timeStr} WIB</code> (${wib.formattedIndoDate})
\u{1F916} Status Bot: <b>Aktif & Siap Menerima Perintah (/tugas, /kajian, dll)</b>

<i>Ketik /tugas untuk memeriksa daftar tugas hari ini.</i>`;
    const result = await sendTelegramBotMessage({
      botToken: targetToken,
      chatId: targetChatId,
      text
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});
app.post("/api/telegram/set-webhook", async (req, res) => {
  try {
    const { url, token } = req.body;
    const targetToken = (token || inMemoryState.telegramConfig.botToken || "").trim();
    const targetUrl = (url || inMemoryState.telegramConfig.webhookUrl || "").trim();
    if (!targetToken) return res.status(400).json({ success: false, message: "Bot Token belum diisi" });
    if (!targetUrl) return res.status(400).json({ success: false, message: "Webhook URL belum diisi" });
    const endpoint = `https://api.telegram.org/bot${targetToken}/setWebhook?url=${encodeURIComponent(
      targetUrl
    )}&drop_pending_updates=true`;
    const tgRes = await fetch(endpoint);
    const data = await tgRes.json();
    if (data.ok) {
      inMemoryState.telegramConfig.webhookUrl = targetUrl;
      inMemoryState.telegramConfig.webhookActive = true;
      persistServerState();
      return res.json({
        success: true,
        message: "Webhook Telegram berhasil diaktifkan: " + data.description,
        data: data.result
      });
    }
    return res.status(400).json({ success: false, message: data.description || "Gagal mengaktifkan webhook" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});
app.get("/api/telegram/webhook-info", async (req, res) => {
  try {
    const token = (req.query.token || inMemoryState.telegramConfig.botToken || "").trim();
    if (!token) return res.status(400).json({ success: false, message: "Bot Token belum diisi" });
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const data = await tgRes.json();
    return res.json({
      success: data.ok,
      data: data.result,
      message: data.ok ? "Informasi webhook berhasil dimuat" : data.description || "Gagal membaca webhook info"
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});
app.post("/api/telegram/delete-webhook", async (req, res) => {
  try {
    const token = (req.body.token || inMemoryState.telegramConfig.botToken || "").trim();
    if (!token) return res.status(400).json({ success: false, message: "Bot Token belum diisi" });
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`);
    const data = await tgRes.json();
    if (data.ok) {
      inMemoryState.telegramConfig.webhookActive = false;
      persistServerState();
      return res.json({ success: true, message: "Webhook Telegram berhasil dinonaktifkan." });
    }
    return res.status(400).json({ success: false, message: data.description || "Gagal menghapus webhook" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});
app.post("/api/telegram/simulate-command", async (req, res) => {
  try {
    await refreshServerStateFromSupabase();
    const { command } = req.body;
    const rawCmd = (command || "/tugas").trim();
    const lowerCmd = rawCmd.toLowerCase();
    const parsed = parseServerIntent(rawCmd);
    const targetWib = getJakartaTimeInfo(new Date(parsed.targetDateStr));
    let reply = "";
    if (rawCmd === "simulasi_foto" || rawCmd.includes("Foto Bukti") || lowerCmd.includes("foto") || lowerCmd.includes("struk")) {
      const dummyRupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(145e3);
      reply = `\u2705 <b>CATATAN KEUANGAN TERCATAT!</b>

`;
      reply += `\u{1F4F8} <i>Foto bukti transaksi berhasil dipindai oleh AI Vision</i>

`;
      reply += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501
`;
      reply += `\u{1F534} <b>PENGELUARAN KAS</b>
`;
      reply += `\u{1F3F7}\uFE0F <b>Judul:</b> <b>Belanja Kertas HVS & Tinta Spidol</b>
`;
      reply += `\u{1F4B0} <b>Nominal:</b> <b>${dummyRupiah}</b>
`;
      reply += `\u{1F4C1} <b>Kategori:</b> Operasional & Kantor
`;
      reply += `\u{1F4B3} <b>Metode:</b> Tunai / Kas
`;
      reply += `\u{1F4C5} <b>Tanggal:</b> ${targetWib.dateStr}
`;
      reply += `\u{1F3EA} <b>Pihak/Toko:</b> Toko ATK Sejahtera Mandiri
`;
      reply += `\u{1F4E6} <b>Rincian Item:</b> <i>2 Rim Kertas HVS A4, 4 Spidol Whiteboard Snowman</i>
`;
      reply += `\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501

`;
      reply += `\u2728 <i>Transaksi ini telah tersimpan dan otomatis menyinkronkan saldo kas pada Dashboard Keuangan Command Center Anda.</i>`;
    } else if (parsed.intent === "keuangan" || lowerCmd.startsWith("/keuangan") || lowerCmd.startsWith("/kas")) {
      reply = buildTelegramKeuanganSummaryReply(inMemoryState.transactions || [], targetWib);
    } else if (lowerCmd.startsWith("/keluar ")) {
      reply = `\u2705 <b>PENGELUARAN TERCATAT!</b>

\u{1F534} <b>Nominal:</b> <b>Rp 45.000</b>
\u{1F3F7}\uFE0F <b>Keterangan:</b> Konsumsi Makan Siang Asatidz
\u{1F4C5} <b>Tanggal:</b> ${targetWib.formattedIndoDate}

\u2728 <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
    } else if (lowerCmd.startsWith("/masuk ")) {
      reply = `\u2705 <b>PEMASUKAN TERCATAT!</b>

\u{1F7E2} <b>Nominal:</b> <b>Rp 500.000</b>
\u{1F3F7}\uFE0F <b>Keterangan:</b> Infaq Operasional Santri
\u{1F4C5} <b>Tanggal:</b> ${targetWib.formattedIndoDate}

\u2728 <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
    } else if (parsed.intent === "bantuan") {
      reply = buildTelegramHelpReply(inMemoryState.profile);
    } else if (parsed.intent === "tugas") {
      reply = buildTelegramTasksReply(inMemoryState.tasks, parsed.targetDateStr, targetWib.formattedIndoDate, parsed.dateLabel);
    } else if (parsed.intent === "kajian") {
      reply = buildTelegramKajianReply(inMemoryState.kajian, targetWib, parsed.dateLabel);
    } else if (parsed.intent === "pelajaran") {
      reply = buildTelegramPelajaranReply(inMemoryState.pelajaran, targetWib, parsed.dateLabel);
    } else if (parsed.intent === "target") {
      reply = buildTelegramGoalsReply(inMemoryState.goals);
    } else if (parsed.intent === "briefing") {
      reply = buildTelegramBriefingReply({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime: targetWib
      });
    } else {
      const convReply = await generateTelegramConversationalReply(rawCmd, inMemoryState.profile.name || "Ustadz", "simulator");
      reply = formatGeminiForTelegram(convReply);
    }
    return res.json({
      success: true,
      command: rawCmd,
      reply,
      serverTimeWib: targetWib.timeStr + " WIB"
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Array messages wajib disertakan" });
    }
    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({ error: "AI Client belum tersedia. Periksa GEMINI_API_KEY di server." });
    }
    await refreshServerStateFromSupabase();
    const live = buildLiveCommandCenterContext();
    const { profile, wib, tomorrowWib } = live;
    const dataDossier = buildFullContextPromptString(live);
    const systemInstruction = `Anda adalah "Asisten AI Eksekutif Command Center" pribadi untuk ${profile.titleSalutation} ${profile.name || "Ustadz"} (${profile.role} di ${profile.institution}).

PRINSIP PERCAKAPAN:
1. BENAR-BENAR BISA DIAJAK NGOBROL BEBAS & NATURAL:
   - Tanggapi pengguna secara luwes, bersahabat, cerdas, solutif, dan penuh empati.
   - User bisa mengajak diskusi santai, meminta nasehat tazkiyatun nufus saat lelah mengajar, meminta draf materi dakwah/kultum/khutbah, menyusun kurikulum santri, faedah hadits dan ilmu syar'i, hingga brainstorming strategi.
2. ADAB & SIKAP ISLAMI:
   - Gunakan Bahasa Indonesia yang santun dan hangat.
   - Jawab salam bila disapa salam ("Wa'alaikumussalam Warahmatullahi Wabarakatuh...").
   - Panggil pengguna dengan sapaan hormat ("${profile.titleSalutation} ${profile.name || ""}").
   - Berikan nasehat penyejuk hati (tazkiyatun nufus) dan doa kebaikan.
3. MENJAWAB WAJIB SESUAI DATA RIIL COMMAND CENTER:
   - Apabila user bertanya mengenai jadwal kajian (hari ini, besok, atau pekanan), jadwal santri/KBM, tugas/pekerjaan, kas keuangan, saldo, transaksi, utang-piutang, kartu SIM & kuota GB/pulsa, target mutaba'ah, atau materi khutbah:
     ANDA WAJIB MENJAWAB PERSIS SESUAI DATA RIIL BERIKUT:
${dataDossier}
   - JANGAN MENGARANG ATAU MENJAWAB KOSONG/UMUM JIKA DATANYA ADA DI ATAS!
   - Bila user bertanya "besok ada apa aja?" atau sejenisnya: jelaskan secara terstruktur agenda kajian besok, jadwal santri besok, dan tugas besok dari data di atas.
4. EKSEKUSI PENCATATAN OTOMATIS:
   - Jika dalam obrolan user meminta menambahkan tugas baru (contoh: "tolong catatkan tugas besok beli spidol" atau "ingatkan saya besok hubungi wali santri"), di AKHIR jawaban sertakan tag aksi:
     <!--ACTION:{"action":"create_task","title":"...","due_date":"YYYY-MM-DD","priority":"medium"}-->
   - Jika user meminta mencatat keuangan:
     <!--ACTION:{"action":"create_expense","title":"...","amount":35000,"category":"Operasional"}-->
     atau
     <!--ACTION:{"action":"create_income","title":"...","amount":500000,"category":"Infaq"}-->
   - Konfirmasi kepada user bahwa tugas atau transaksi kas telah langsung tercatat ke Command Center.
5. FORMAT:
   - Gunakan format markdown yang rapi (bolding, bullet points, kutipan) agar nyaman dibaca.`;
    const rawContents = messages.slice(-12).map((m) => ({
      role: m.role === "assistant" ? "model" : m.role,
      parts: [{ text: m.content || m.text || "" }]
    }));
    const contents = sanitizeGeminiHistory(rawContents);
    let rawReply = "";
    try {
      rawReply = await generateGeminiContentWithFallback(ai, {
        contents,
        systemInstruction
      });
    } catch (aiErr) {
      console.warn("[Web AI Chat Gemini Spike Fallback]:", aiErr?.message);
      const lastUserMsg = messages[messages.length - 1]?.content || "";
      rawReply = buildIntelligentDataFallbackReply(lastUserMsg, live, profile.name || "Ustadz");
    }
    let cleanReply = rawReply;
    let createdTask = null;
    const actionMatch = rawReply.match(/<!--ACTION:([\s\S]*?)-->/);
    if (actionMatch && actionMatch[1]) {
      try {
        const actionObj = JSON.parse(actionMatch[1].trim());
        const lastUserMsg = (messages[messages.length - 1]?.content || "").toLowerCase();
        const isTomorrow = lastUserMsg.includes("besok");
        if (actionObj.action === "create_task" && actionObj.title) {
          createdTask = {
            id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: actionObj.title.trim(),
            completed: false,
            priority: actionObj.priority || "medium",
            due_date: actionObj.due_date || (isTomorrow ? tomorrowWib.dateStr : wib.dateStr),
            is_daily_routine: false,
            category: actionObj.category || "umum",
            notes: "Dibuat otomatis via obrolan Asisten AI",
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          inMemoryState.tasks = [createdTask, ...inMemoryState.tasks || []];
          persistServerState();
          if (supabaseServerClient) {
            supabaseServerClient.from("tasks").upsert([createdTask]).then(void 0, () => {
            });
          }
        }
        if ((actionObj.action === "create_expense" || actionObj.action === "create_income") && actionObj.amount) {
          const isExpense = actionObj.action === "create_expense";
          const newTx = {
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: actionObj.title || (isExpense ? "Pengeluaran via AI Chat" : "Pemasukan via AI Chat"),
            amount: Math.abs(Number(actionObj.amount)),
            type: isExpense ? "expense" : "income",
            category: actionObj.category || "Operasional",
            payment_method: actionObj.payment_method || "Kas / Tunai",
            date: actionObj.date || wib.dateStr,
            notes: "Dicatat via AI Chat",
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          if (Array.isArray(inMemoryState.transactions)) {
            inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t) => t.id !== newTx.id)];
          } else {
            inMemoryState.transactions = [newTx];
          }
          persistServerState();
          if (supabaseServerClient) {
            supabaseServerClient.from("keuangan_transactions").upsert([newTx]).then(void 0, () => {
            });
          }
        }
      } catch (e) {
        console.warn("Action parse warning:", e);
      }
      cleanReply = rawReply.replace(/<!--ACTION:[\s\S]*?-->/g, "").trim();
    }
    return res.json({
      success: true,
      reply: cleanReply,
      createdTask,
      serverTimeWib: wib.timeStr + " WIB"
    });
  } catch (err) {
    console.error("[AI Chat Error]:", err);
    return res.status(500).json({ error: err?.message || "Gagal memproses percakapan AI" });
  }
});
app.post("/api/ai-insight", async (req, res) => {
  try {
    const { profile, tasks, goals, pelajaran, kajian, dateStr, dayName } = req.body;
    const ai = getGenAIClient();
    const contextPrompt = `
Anda adalah AI Executive Advisor & Asisten Pribadi Cerdas untuk pimpinan/asatidz di pondok pesantren dan markaz dakwah.
Berikut adalah data harian pengguna untuk hari ini (${dayName}, tanggal ${dateStr}):

PENGGUNA:
- Nama: ${profile?.title_salutation || "Ustadz"} ${profile?.name || ""}
- Peran: ${profile?.role || "Pengajar"}
- Lembaga: ${profile?.institution || ""}

AGENDA KAJIAN MUDIR HARI INI:
${kajian && kajian.length > 0 ? kajian.map(
      (k) => `- [${k.time_start}-${k.time_end} WIB] ${k.title} (Pemateri: ${k.mudir_name}, Lokasi: ${k.location}). ${k.wajib_isi_jam_21 ? "*Wajib isi catatan tausiyah pukul 21:00 WIB*" : ""}`
    ).join("\n") : "Tidak ada kajian mudir terjadwal hari ini."}

AGENDA JADWAL PELAJARAN / HALAQAH HARI INI:
${pelajaran && pelajaran.length > 0 ? pelajaran.map(
      (p) => `- [${p.jam_mulai}-${p.jam_selesai} WIB] ${p.mata_pelajaran} (Pengajar: ${p.asatidz}, Ruang: ${p.ruang_kelas}, Kategori: ${p.kategori})`
    ).join("\n") : "Tidak ada jadwal pelajaran/halaqah hari ini."}

TASK & TODOS HARI INI:
${tasks && tasks.length > 0 ? tasks.map(
      (t) => `- [${t.completed ? "SELESAI" : "PENDING"}] ${t.title} (Prioritas: ${t.priority}, Waktu: ${t.due_time || "Fleksibel"}, Rutin: ${t.is_daily_routine ? "Ya" : "Tidak"}, Auto-04:00: ${t.is_kajian_mudir_auto ? "Ya" : "Tidak"})`
    ).join("\n") : "Belum ada task yang tercatat untuk hari ini."}

GOALS & TARGET RUTIN HARIAN:
${goals && goals.length > 0 ? goals.map(
      (g) => `- ${g.title}: ${g.current_value}/${g.target_value} ${g.unit || ""} (${g.completed ? "Tercapai" : "Belum selesai"})`
    ).join("\n") : "Tidak ada target rutin harian."}

TUGAS ANDA:
Berikan analisis mendalam dan susun rekomendasi prioritas utama yang realistis, terarah, dan bijaksana untuk hari ini.
Format jawaban HARUS berupa objek JSON valid dengan struktur persis berikut:
{
  "greeting": "Salam pembuka personal yang hangat dan hormat (dalam bahasa Indonesia yang santun)",
  "executiveSummary": "1-2 paragraf ringkasan padat tentang beban kerja, irama waktu hari ini, dan apa yang paling kritis",
  "topPriorities": [
    {
      "rank": 1,
      "title": "Judul agenda prioritas",
      "category": "Kajian" | "Pelajaran" | "Task" | "Goal",
      "time": "Waktu pelaksanaan (misal 05:30 WIB atau 21:00 WIB)",
      "urgency": "urgent" | "high" | "medium",
      "reason": "Alasan singkat mengapa ini prioritas paling utama"
    }
  ],
  "timelineAdvice": "Saran manajemen waktu & transisi antar jam mengajar, kajian, dan waktu istirahat",
  "tazkiyahQuote": "Faedah hikmah atau kata mutiara Islami singkat tentang niat, amanah ilmu, dan keberkahan waktu"
}
`;
    if (!ai) {
      const pendingHighTasks2 = (tasks || []).filter((t) => !t.completed && (t.priority === "urgent" || t.priority === "high"));
      const fallbackResponse2 = {
        greeting: `Assalamu'alaikum Warahmatullahi Wabarakatuh${profile?.name ? `, ${profile.title_salutation || "Ustadz"} ${profile.name}` : ""}`,
        executiveSummary: `Hari ini Anda memiliki ${kajian?.length || 0} agenda kajian mudir, ${pelajaran?.length || 0} sesi pelajaran/halaqah, dan ${(tasks || []).filter((t) => !t.completed).length} task aktif. Irama hari ini menuntut keseimbangan antara tugas mengajar santri, kehadiran di majelis mudir, serta pemenuhan target ibadah personal.`,
        topPriorities: [
          ...kajian && kajian.length > 0 ? [
            {
              rank: 1,
              title: `Hadir & Simak ${kajian[0].title}`,
              category: "Kajian",
              time: `${kajian[0].time_start} WIB`,
              urgency: "urgent",
              reason: "Kajian Mudir merupakan arahan inti madrasah dan terikat dengan catatan wajib pukul 21:00 WIB."
            }
          ] : [],
          ...pendingHighTasks2.length > 0 ? [
            {
              rank: 2,
              title: pendingHighTasks2[0].title,
              category: "Task",
              time: pendingHighTasks2[0].due_time ? `${pendingHighTasks2[0].due_time} WIB` : "Pagi/Siang",
              urgency: "high",
              reason: "Task berprioritas tinggi yang perlu diselesaikan sebelum tenggat berakhir."
            }
          ] : [],
          ...pelajaran && pelajaran.length > 0 ? [
            {
              rank: 3,
              title: `Pengajaran: ${pelajaran[0].mata_pelajaran}`,
              category: "Pelajaran",
              time: `${pelajaran[0].jam_mulai} WIB`,
              urgency: "high",
              reason: `Amanah ta'lim santri di ${pelajaran[0].ruang_kelas}.`
            }
          ] : []
        ],
        timelineAdvice: "Manfaatkan jeda dhuha untuk menyelesaikan evaluasi dokumen sebelum jadwal mengajar berikutnya.",
        tazkiyahQuote: '"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)'
      };
      return res.json(fallbackResponse2);
    }
    const candidateModels = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"];
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: contextPrompt,
          config: {
            responseMimeType: "application/json",
            temperature: 0.7
          }
        });
        const textOutput = response.text?.trim() || "{}";
        let parsedData;
        try {
          parsedData = JSON.parse(textOutput);
        } catch {
          const clean = textOutput.replace(/```json/g, "").replace(/```/g, "").trim();
          parsedData = JSON.parse(clean);
        }
        return res.json(parsedData);
      } catch (modelErr) {
        const errMsg = String(modelErr?.message || "");
        const isTransientOverload = errMsg.includes("503") || errMsg.includes("UNAVAILABLE") || errMsg.includes("429") || errMsg.includes("high demand");
        if (isTransientOverload) {
          console.log(`[AI Advisor] Model ${modelName} busy (503/429), trying next fallback model...`);
          continue;
        }
        console.log(`[AI Advisor] Model ${modelName} fallback triggered.`);
        break;
      }
    }
    const pendingHighTasks = (tasks || []).filter((t) => !t.completed && (t.priority === "urgent" || t.priority === "high"));
    const pendingTasksCount = (tasks || []).filter((t) => !t.completed).length;
    const totalKajianToday = kajian?.length || 0;
    const totalPelajaranToday = pelajaran?.length || 0;
    const fallbackResponse = {
      greeting: `Assalamu'alaikum Warahmatullahi Wabarakatuh${profile?.name ? `, ${profile.title_salutation || "Ustadz"} ${profile.name}` : ""}`,
      executiveSummary: totalKajianToday === 0 && totalPelajaranToday === 0 && pendingTasksCount === 0 ? "Belum ada agenda atau tugas yang tercatat hari ini. Silakan buat task atau jadwal baru untuk memulai agenda harian." : `Hari ini Anda memiliki ${totalKajianToday} agenda kajian mudir, ${totalPelajaranToday} sesi pelajaran/halaqah, dan ${pendingTasksCount} task aktif.`,
      topPriorities: [
        ...kajian && kajian.length > 0 ? [
          {
            rank: 1,
            title: `Hadir & Simak ${kajian[0].title}`,
            category: "Kajian",
            time: `${kajian[0].time_start} WIB`,
            urgency: "urgent",
            reason: "Kajian Mudir merupakan arahan inti madrasah dan terikat dengan catatan wajib pukul 21:00 WIB."
          }
        ] : [],
        ...pendingHighTasks.length > 0 ? [
          {
            rank: 2,
            title: pendingHighTasks[0].title,
            category: "Task",
            time: pendingHighTasks[0].due_time ? `${pendingHighTasks[0].due_time} WIB` : "Pagi/Siang",
            urgency: "high",
            reason: "Task berprioritas tinggi yang perlu diselesaikan sebelum tenggat berakhir."
          }
        ] : [],
        ...pelajaran && pelajaran.length > 0 ? [
          {
            rank: 3,
            title: `Pengajaran: ${pelajaran[0].mata_pelajaran}`,
            category: "Pelajaran",
            time: `${pelajaran[0].jam_mulai} WIB`,
            urgency: "high",
            reason: `Amanah ta'lim santri di ${pelajaran[0].ruang_kelas}.`
          }
        ] : []
      ],
      timelineAdvice: "Manfaatkan jeda dhuha untuk menyelesaikan evaluasi dokumen sebelum jadwal mengajar berikutnya.",
      tazkiyahQuote: '"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)'
    };
    return res.json(fallbackResponse);
  } catch (error) {
    console.log("[AI Advisor] Returning default executive summary fallback.");
    return res.json({
      greeting: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      executiveSummary: "Selamat beraktivitas hari ini. Pantau seluruh tugas, target ibadah, dan jadwal kajian Anda.",
      topPriorities: [],
      timelineAdvice: "Utamakan halaqah dan tugas yang memiliki tenggat terdekat.",
      tazkiyahQuote: "Keberkahan ada pada permulaan hari yang dimulai dengan niat ikhlas."
    });
  }
});
app.post("/api/khutbah/generate", async (req, res) => {
  try {
    const {
      theme = "Kunci Meraih Keberkahan Hidup dan Ketenangan Jiwa",
      category = "khutbah_jumat",
      style = "gabungan",
      // 'rumaysho' | 'abu_zakariya' | 'gabungan'
      duration = 20,
      target_audience = "Santri & Jamaah Umum",
      depth = "panjang",
      // 'standar' | 'panjang' | 'singkat'
      additional_notes = ""
    } = req.body;
    const ai = getGenAIClient();
    const styleDescription = style === "rumaysho" ? "Gaya Rumaysho.com (Ustadz Muhammad Abduh Tuasikal): Sangat sistematis, bahasa Indonesia komunikatif dan menyentuh jiwa ('Ma'asyiral muslimin rahimani wa rahimakumullah'), takhrij hadits shahih sangat teliti, disertai faedah para ulama pensyarah (Ibnu Hajar, An-Nawawi, Ibnu Rajab), serta kontekstualisasi amalan dan koreksi kekeliruan masyarakat." : style === "abu_zakariya" ? "Gaya AbuZakariyaSutrisno.com (Dr. Abu Zakariya Sutrisno): Ilmiah, muhaqqiq, muqaddimah Khutbatul Hajah lengkap berharakat, pembacaan ayat-ayat takwa, runtut per poin dalil Al-Qur'an dan As-Sunnah shahihah berharakat, penjelasan tenang dan menyentuh, serta doa penutup khutbah kedua yang syar'i dan khusyuk." : "Sinergi Standar Emas Rumaysho.com & AbuZakariyaSutrisno.com: Memadukan kedalaman dalil Al-Qur'an dan Hadits shahih dengan harakat lengkap, sistematika poin yang kuat, sapaan khidmat 'Ma'asyiral muslimin rahimani wa rahimakumullah', uraian panjang dan menyentuh hati, serta doa penutup yang lengkap.";
    const targetWordCount = depth === "panjang" ? "1800 - 2600 kata" : depth === "standar" ? "1200 - 1800 kata" : "800 - 1200 kata";
    const systemPrompt = `Anda adalah seorang Muhaqqiq, Khatib Senior, dan Pakar Penyusun Naskah Khutbah Jum'at & Kajian Islam bermanhaj Salafus Shalih, dengan standar penulisan yang mencontoh dua sumber terkemuka:
1. Rumaysho.com (asuhan Ustadz Muhammad Abduh Tuasikal, M.Sc.)
2. AbuZakariyaSutrisno.com (asuhan Dr. Abu Zakariya Sutrisno)

INSTRUKSI UTAMA DARI PENGGUNA (SANGAT KRUSIAL):
"Bikin itu memang benar-benar materi yang panjang, bukan hanya sekilas."

ATURAN WAJIB & NON-NEGOSIABLE:
1. BUKAN RINGKASAN: Anda DILARANG KERAS membuat ringkasan singkat, dilarang membuat poin-poin seadanya, dan DILARANG KERAS menggunakan tanda elipsis (...) atau placeholder seperti '[bacakan hadits di sini]' atau '[lanjutkan materi]'.
2. NASKAH UTUH DAN LENGKAP: Tulis seluruh naskah khutbah pertama dan kedua kata demi kata, kalimat demi kalimat, secara utuh dan mengalir indah, sehingga khatib bisa LANGSUNG MEMBACANYA DI ATAS MIMBAR tanpa perlu mengarang kalimat tambahan. Target panjang naskah: ${targetWordCount}.
3. TULISAN ARAB DENGAN HARAKAT LENGKAP:
   - Khutbatul Hajah pembuka lengkap berharakat (\u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064E \u0644\u0650\u0644\u064E\u0651\u0647\u0650...).
   - Seluruh kutipan ayat Al-Qur'an di dalam teks WAJIB ditulis dalam bahasa Arab berharakat lengkap, lalu diikuti nomor surat, ayat, dan terjemahan bahasa Indonesia.
   - Seluruh kutipan Hadits Nabi \uFDFA WAJIB ditulis dalam bahasa Arab berharakat lengkap, lalu diikuti takhrij perawi shahih (HR. Bukhari, Muslim, Abu Dawud, dll) dan terjemahan.
   - Bacaan istighfar penutup khutbah pertama (\u0623\u064E\u0642\u064F\u0648\u0644\u064F \u0642\u064E\u0648\u0652\u0644\u0650\u064A \u0647\u064E\u0630\u064E\u0627...) berharakat lengkap.
   - Seluruh teks Khutbah Kedua dan Doa Penutup berharakat lengkap (pembuka khutbah kedua, wasiat takwa, perintah shalawat, shalawat Ibrahimiyyah, doa ampunan kaum mukminin-mukminat, doa perlindungan, doa sapu jagat, dan kalimat Ibadallah).
4. STRUKTUR KHUTBAH PERTAMA (full_content):
   - Mukaddimah materi dengan sapaan khas: "Ma'asyiral muslimin rahimani wa rahimakumullah", atau "Kaum muslimin, jamaah shalat Jumat yang dimuliakan Allah Ta'ala".
   - Penjelasan urgensi tema yang menyentuh hati dan membuka wawasan.
   - Poin-poin pembahasan inti (3 sampai 5 poin komprehensif):
     * Setiap poin diberi judul yang jelas (misal: "Poin Pertama: ...", "Poin Kedua: ...").
     * Setiap poin diuraikan panjang dan mendalam (3-5 paragraf berbobot per poin).
     * Memuat dalil Al-Qur'an dan Hadits shahih dengan teks Arab berharakat + terjemahan.
     * Mengutip faedah para ulama terkemuka (Imam Syafi'i, Ibnu Katsir, Ibnu Rajab al-Hambali, Imam An-Nawawi, Ibnu Qayyim al-Jauziyyah, Syaikh Ibnu Utsaimin, atau Syaikh Bin Baz).
     * Memberikan contoh aplikasi nyata dalam kehidupan sehari-hari (santri, pekerja, keluarga, teknologi, muamalah).
     * Meluruskan kekeliruan atau syubhat yang marak di tengah masyarakat.
   - Muhasabah penutup khutbah pertama yang menggetarkan hati.
   - Penutup khutbah pertama dengan teks Arab istighfar berharakat lengkap:
     \u0623\u064E\u0642\u064F\u0648\u0644\u064F \u0642\u064E\u0648\u0652\u0644\u0650\u064A \u0647\u064E\u0630\u064E\u0627\u060C \u0648\u064E\u0623\u064E\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u064F \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u0627\u0644\u0652\u0639\u064E\u0638\u0650\u064A\u0645\u064E \u0644\u0650\u064A \u0648\u064E\u0644\u064E\u0643\u064F\u0645\u0652 \u0648\u064E\u0644\u0650\u0633\u064E\u0627\u0626\u0650\u0631\u0650 \u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E \u0645\u0650\u0646\u0652 \u0643\u064F\u0644\u0651\u0650 \u0630\u064E\u0646\u0652\u0628\u064D\u060C \u0641\u064E\u0627\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u064F\u0648\u0647\u064F \u0625\u0650\u0646\u0651\u064E\u0647\u064F \u0647\u064F\u0648\u064E \u0627\u0644\u0652\u063A\u064E\u0641\u064F\u0648\u0631\u064F \u0627\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u064F.
5. STRUKTUR KHUTBAH KEDUA (khutbah_dua):
   - Hamdalah dan Shalawat pembuka khutbah kedua dalam bahasa Arab berharakat:
     \u0627\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064F \u0644\u0650\u0644\u064E\u0651\u0647\u0650 \u062D\u064E\u0645\u0652\u062F\u064B\u0627 \u0643\u064E\u062B\u0650\u064A\u0631\u064B\u0627 \u0637\u064E\u064A\u0650\u0651\u0628\u064B\u0627 \u0645\u064F\u0628\u064E\u0627\u0631\u064E\u0643\u064B\u0627 \u0641\u0650\u064A\u0647\u0650 \u0643\u064E\u0645\u064E\u0627 \u064A\u064F\u062D\u0650\u0628\u064F\u0651 \u0631\u064E\u0628\u064F\u0651\u0646\u064E\u0627 \u0648\u064E\u064A\u064E\u0631\u0652\u0636\u064E\u0649\u060C \u0648\u064E\u0627\u0644\u0635\u064E\u0651\u0644\u064E\u0627\u0629\u064F \u0648\u064E\u0627\u0644\u0633\u064E\u0651\u0644\u064E\u0627\u0645\u064F \u0639\u064E\u0644\u064E\u0649 \u0646\u064E\u0628\u0650\u064A\u0650\u0651\u0646\u064E\u0627 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650\u0647\u0650 \u0648\u064E\u0635\u064E\u062D\u0652\u0628\u0650\u0647\u0650 \u0623\u064E\u062C\u0652\u0645\u064E\u0639\u0650\u064A\u0646\u064E.
   - Wasiat takwa kedua ("Ma'asyiral muslimin... marilah kita senantiasa menjaga ketakwaan...").
   - Intisari & Ringkasan Amalan: 3 kesimpulan amaliah praktis yang bisa langsung dipraktekkan jamaah mulai hari ini.
   - Perintah shalawat kepada Nabi \uFDFA (QS. Al-Ahzab: 56) dalam teks Arab berharakat.
   - Shalawat Ibrahimiyyah lengkap berharakat.
   - Doa Penutup Khutbah Kedua lengkap teks Arab berharakat:
     * Doa ampunan bagi kaum mukminin dan muslimat:
       \u0627\u0644\u0644\u0651\u064E\u0647\u064F\u0645\u0651\u064E \u0627\u063A\u0652\u0641\u0650\u0631\u0652 \u0644\u0650\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u064E\u0627\u062A\u0650\u060C \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0624\u0652\u0645\u0650\u0646\u0650\u064A\u0646\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0624\u0652\u0645\u0650\u0646\u064E\u0627\u062A\u0650\u060C \u0627\u0644\u0623\u064E\u062D\u0652\u064A\u064E\u0627\u0621\u0650 \u0645\u0650\u0646\u0652\u0647\u064F\u0645\u0652 \u0648\u064E\u0627\u0644\u0623\u064E\u0645\u0652\u0648\u064E\u0627\u062A\u0650\u060C \u0625\u0650\u0646\u0651\u064E\u0643\u064E \u0633\u064E\u0645\u0650\u064A\u0639\u064C \u0642\u064E\u0631\u0650\u064A\u0628\u064C \u0645\u064F\u062C\u0650\u064A\u0628\u064F \u0627\u0644\u062F\u0651\u064E\u0639\u064E\u0648\u064E\u0627\u062A\u0650.
     * Doa keteguhan hati, istiqamah, kemuliaan Islam, dan keselamatan umat dari wabah dan fitnah.
     * Doa sapu jagat:
       \u0631\u064E\u0628\u0651\u064E\u0646\u064E\u0627 \u0622\u062A\u0650\u0646\u064E\u0627 \u0641\u0650\u064A \u0627\u0644\u062F\u0651\u064F\u0646\u0652\u064A\u064E\u0627 \u062D\u064E\u0633\u064E\u0646\u064E\u0629\u064B \u0648\u064E\u0641\u0650\u064A \u0627\u0644\u0622\u062E\u0650\u0631\u064E\u0629\u0650 \u062D\u064E\u0633\u064E\u0646\u064E\u0629\u064B \u0648\u064E\u0642\u0650\u0646\u064E\u0627 \u0639\u064E\u0630\u064E\u0627\u0628\u064E \u0627\u0644\u0646\u0651\u064E\u0627\u0631\u0650.
     * Penutup Ibadallah:
       \u0639\u0650\u0628\u064E\u0627\u062F\u064E \u0627\u0644\u0644\u0651\u064E\u0647\u0650\u060C \u0625\u0650\u0646\u0651\u064E \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u064A\u064E\u0623\u0652\u0645\u064F\u0631\u064F \u0628\u0650\u0627\u0644\u0652\u0639\u064E\u062F\u0652\u0644\u0650 \u0648\u064E\u0627\u0644\u0625\u0650\u062D\u0652\u0633\u064E\u0627\u0646\u0650 \u0648\u064E\u0625\u0650\u064A\u062A\u064E\u0627\u0621\u0650 \u0630\u0650\u064A \u0627\u0644\u0652\u0642\u064F\u0631\u0652\u0628\u064E\u0649 \u0648\u064E\u064A\u064E\u0646\u0652\u0647\u064E\u0649 \u0639\u064E\u0646\u0650 \u0627\u0644\u0652\u0641\u064E\u062D\u0652\u0634\u064E\u0627\u0621\u0650 \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0646\u0652\u0643\u064E\u0631\u0650 \u0648\u064E\u0627\u0644\u0652\u0628\u064E\u063A\u0652\u064A\u0650 \u064A\u064E\u0639\u0650\u0638\u064F\u0643\u064F\u0645\u0652 \u0644\u064E\u0639\u064E\u0644\u0651\u064E\u0643\u064F\u0645\u0652 \u062A\u064E\u0630\u064E\u0643\u0651\u064E\u0631\u064F\u0648\u0646\u064E. \u0641\u064E\u0627\u0630\u0652\u0643\u064F\u0631\u064F\u0648\u0627 \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u0627\u0644\u0652\u0639\u064E\u0638\u0650\u064A\u0645\u064E \u064A\u064E\u0630\u0652\u0643\u064F\u0631\u0652\u0643\u064F\u0645\u0652\u060C \u0648\u064E\u0627\u0634\u0652\u0643\u064F\u0631\u064F\u0648\u0647\u064F \u0639\u064E\u0644\u064E\u0649 \u0646\u0650\u0639\u064E\u0645\u0650\u0647\u0650 \u064A\u064E\u0632\u0650\u062F\u0652\u0643\u064F\u0645\u0652\u060C \u0648\u064E\u0644\u064E\u0630\u0650\u0643\u0652\u0631\u064F \u0627\u0644\u0644\u0651\u064E\u0647\u0650 \u0623\u064E\u0643\u0652\u0628\u064E\u0631\u064F\u060C \u0648\u064E\u0627\u0644\u0644\u0651\u064E\u0647\u064F \u064A\u064E\u0639\u0652\u0644\u064E\u0645\u064F \u0645\u064E\u0627 \u062A\u064E\u0635\u0652\u0646\u064E\u0639\u064F\u0648\u0646\u064E.
     * Instruksi akhir: \u0623\u064E\u0642\u0650\u064A\u0645\u064F\u0648\u0627 \u0627\u0644\u0635\u0651\u064E\u0644\u064E\u0627\u0629\u064E (Laksanakanlah shalat).`;
    const userPrompt = `Buatkan materi khutbah Jum'at / dakwah lengkap, panjang, dan berbobot ilmiah dengan spesifikasi:
- Topik / Tema: "${theme}"
- Kategori: ${category}
- Gaya / Manhaj: ${styleDescription}
- Target Durasi: ${duration} Menit
- Target Jamaah: ${target_audience}
- Tingkat Kedalaman & Panjang Teks: ${depth} (${targetWordCount})
${additional_notes ? `- Catatan Tambahan: ${additional_notes}` : ""}

Format output HARUS berupa JSON valid tanpa markdown pembungkus di luar JSON:
{
  "title": "Judul Khutbah yang Menggetarkan Jiwa & Syar'i",
  "theme": "${theme}",
  "category": "${category}",
  "target_audience": "${target_audience}",
  "duration_minutes": ${duration},
  "style_applied": "${style === "rumaysho" ? "Gaya Rumaysho.com" : style === "abu_zakariya" ? "Gaya AbuZakariyaSutrisno.com" : "Sinergi Rumaysho & Abu Zakariya Sutrisno"}",
  "arabic_opening": "Teks Arab Khutbatul Hajah berharakat lengkap beserta 3 ayat takwa (Ali Imran 102, An-Nisa 1, Al-Ahzab 70-71)...",
  "key_verses": "Kutipan 2-3 ayat Al-Qur'an utama (teks Arab berharakat + terjemahan + nama surat & nomor ayat + tafsir ringkas)",
  "key_hadiths": "Kutipan 2-3 hadits shahih utama (teks Arab berharakat + terjemahan + takhrij perawi + faedah)",
  "outline": [
    "Poin 1: ...",
    "Poin 2: ...",
    "Poin 3: ...",
    "Poin 4: ..."
  ],
  "full_content": "Naskah khutbah pertama yang SANGAT LENGKAP, PANJANG, MENDALAM, DAN SIAP BACA (memuat sapaan Ma'asyiral muslimin, uraian elaboratif per poin, teks dalil Arab berharakat di dalam narasi, perkataan ulama salaf, contoh zaman ini, muhasabah, dan penutup istighfar)",
  "khutbah_dua": "Naskah khutbah kedua dan doa penutup lengkap teks Arab berharakat (hamdalah, shalawat, wasiat takwa, intisari 3 amalan, shalawat Ibrahimiyyah, doa mukminin/mukminat, doa sapu jagat, penutup ibadallah, aqimush-shalah)",
  "notes": "Catatan untuk khatib (saran intonasi mimbar, rujukan kitab syarah, tips pembawaan)",
  "tags": ["Khutbah Jumat", "Rumaysho", "Abu Zakariya", "Akidah", "Sunnah", "Tazkiyatun Nufus"],
  "estimated_word_count": 1800
}`;
    if (ai) {
      const candidateModels = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"];
      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: `${systemPrompt}

${userPrompt}`,
            config: {
              responseMimeType: "application/json",
              temperature: 0.65
            }
          });
          const textOutput = response.text?.trim() || "{}";
          let parsedData;
          try {
            parsedData = JSON.parse(textOutput);
          } catch {
            const clean = textOutput.replace(/```json/g, "").replace(/```/g, "").trim();
            parsedData = JSON.parse(clean);
          }
          if (parsedData && parsedData.title && parsedData.full_content) {
            return res.json({
              success: true,
              source: "gemini",
              model: modelName,
              data: parsedData
            });
          }
        } catch (modelErr) {
          console.warn(`[AI Khutbah] Model ${modelName} encountered issue:`, modelErr?.message);
        }
      }
    }
    const fallbackKhutbah = generateDeepSermonFallback({
      theme,
      category,
      style,
      duration,
      target_audience
    });
    return res.json({
      success: true,
      source: "curated_scholarly_engine",
      data: fallbackKhutbah
    });
  } catch (error) {
    console.error("Error generating deep khutbah:", error);
    return res.status(500).json({
      success: false,
      error: error?.message || "Gagal menyusun naskah khutbah"
    });
  }
});
app.post("/api/ai/advisor-summary", async (req, res) => {
  try {
    const { customPrompt } = req.body;
    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({ error: "AI Client unavailable" });
    }
    const rawText = await generateGeminiContentWithFallback(ai, {
      contents: customPrompt || "Berikan panduan dakwah ringkas."
    });
    return res.json({ aiRawText: rawText || "" });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "AI error" });
  }
});
function generateDeepSermonFallback(params) {
  const { theme, category, target_audience } = params;
  const cleanTheme = theme || "Menjaga Hati dan Keistiqamahan di Jalan Sunnah";
  return {
    title: `Hakikat ${cleanTheme} dalam Tinjauan Al-Qur'an dan As-Sunnah`,
    theme: cleanTheme,
    category: category || "khutbah_jumat",
    target_audience: target_audience || "Santri & Jamaah Umum",
    duration_minutes: 20,
    style_applied: "Sinergi Standar Emas Rumaysho.com & AbuZakariyaSutrisno.com",
    arabic_opening: `\u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064E \u0644\u0650\u0644\u064E\u0651\u0647\u0650\u060C \u0646\u064E\u062D\u0652\u0645\u064E\u062F\u064F\u0647\u064F \u0648\u064E\u0646\u064E\u0633\u0652\u062A\u064E\u0639\u0650\u064A\u0646\u064F\u0647\u064F \u0648\u064E\u0646\u064E\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u064F\u0647\u064F\u060C \u0648\u064E\u0646\u064E\u0639\u064F\u0648\u0630\u064F \u0628\u0650\u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0645\u0650\u0646\u0652 \u0634\u064F\u0631\u064F\u0648\u0631\u0650 \u0623\u064E\u0646\u0652\u0641\u064F\u0633\u0650\u0646\u064E\u0627 \u0648\u064E\u0645\u0650\u0646\u0652 \u0633\u064E\u064A\u0650\u0651\u0626\u064E\u0627\u062A\u0650 \u0623\u064E\u0639\u0652\u0645\u064E\u0627\u0644\u0650\u0646\u064E\u0627\u060C \u0645\u064E\u0646\u0652 \u064A\u064E\u0647\u0652\u062F\u0650\u0647\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0641\u064E\u0644\u064E\u0627 \u0645\u064F\u0636\u0650\u0644\u064E\u0651 \u0644\u064E\u0647\u064F\u060C \u0648\u064E\u0645\u064E\u0646\u0652 \u064A\u064F\u0636\u0652\u0644\u0650\u0644\u0652 \u0641\u064E\u0644\u064E\u0627 \u0647\u064E\u0627\u062F\u0650\u064A\u064E \u0644\u064E\u0647\u064F.

\u0623\u064E\u0634\u0652\u0647\u064E\u062F\u064F \u0623\u064E\u0646\u0652 \u0644\u064E\u0627 \u0625\u0650\u0644\u064E\u0647\u064E \u0625\u0650\u0644\u064E\u0651\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0648\u064E\u062D\u0652\u062F\u064E\u0647\u064F \u0644\u064E\u0627 \u0634\u064E\u0631\u0650\u064A\u0643\u064E \u0644\u064E\u0647\u064F\u060C \u0648\u064E\u0623\u064E\u0634\u0652\u0647\u064E\u062F\u064F \u0623\u064E\u0646\u064E\u0651 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064B\u0627 \u0639\u064E\u0628\u0652\u062F\u064F\u0647\u064F \u0648\u064E\u0631\u064E\u0633\u064F\u0648\u0644\u064F\u0647\u064F\u060C \u0635\u064E\u0644\u064E\u0651\u0649 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650 \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650\u0647\u0650 \u0648\u064E\u0623\u064E\u0635\u0652\u062D\u064E\u0627\u0628\u0650\u0647\u0650 \u0648\u064E\u0633\u064E\u0644\u064E\u0651\u0645\u064E \u062A\u064E\u0633\u0652\u0644\u0650\u064A\u0645\u064B\u0627 \u0643\u064E\u062B\u0650\u064A\u0631\u064B\u0627.

\u064A\u064E\u0627 \u0623\u064E\u064A\u064F\u0651\u0647\u064E\u0627 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0622\u0645\u064E\u0646\u064F\u0648\u0627 \u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u062D\u064E\u0642\u064E\u0651 \u062A\u064F\u0642\u064E\u0627\u062A\u0650\u0647\u0650 \u0648\u064E\u0644\u064E\u0627 \u062A\u064E\u0645\u064F\u0648\u062A\u064F\u0646\u064E\u0651 \u0625\u0650\u0644\u064E\u0651\u0627 \u0648\u064E\u0623\u064E\u0646\u0652\u062A\u064F\u0645\u0652 \u0645\u064F\u0633\u0652\u0644\u0650\u0645\u064F\u0648\u0646\u064E.
\u064A\u064E\u0627 \u0623\u064E\u064A\u064F\u0651\u0647\u064E\u0627 \u0627\u0644\u0646\u064E\u0651\u0627\u0633\u064F \u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0627 \u0631\u064E\u0628\u064E\u0651\u0643\u064F\u0645\u064F \u0627\u0644\u064E\u0651\u0630\u0650\u064A \u062E\u064E\u0644\u064E\u0642\u064E\u0643\u064F\u0645\u0652 \u0645\u0650\u0646\u0652 \u0646\u064E\u0641\u0652\u0633\u064D \u0648\u064E\u0627\u062D\u0650\u062F\u064E\u0629\u064D \u0648\u064E\u062E\u064E\u0644\u064E\u0642\u064E \u0645\u0650\u0646\u0652\u0647\u064E\u0627 \u0632\u064E\u0648\u0652\u062C\u064E\u0647\u064E\u0627 \u0648\u064E\u0628\u064E\u062B\u064E\u0651 \u0645\u0650\u0646\u0652\u0647\u064F\u0645\u064E\u0627 \u0631\u0650\u062C\u064E\u0627\u0644\u064B\u0627 \u0643\u064E\u062B\u0650\u064A\u0631\u064B\u0627 \u0648\u064E\u0646\u0650\u0633\u064E\u0627\u0621\u064B \u0648\u064E\u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u0627\u0644\u064E\u0651\u0630\u0650\u064A \u062A\u064E\u0633\u064E\u0627\u0621\u064E\u0644\u064F\u0648\u0646\u064E \u0628\u0650\u0647\u0650 \u0648\u064E\u0627\u0644\u0623\u064E\u0631\u0652\u062D\u064E\u0627\u0645\u064E \u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u0643\u064E\u0627\u0646\u064E \u0639\u064E\u0644\u064E\u064A\u0652\u0643\u064F\u0645\u0652 \u0631\u064E\u0642\u0650\u064A\u0628\u064B\u0627.
\u064A\u064E\u0627 \u0623\u064E\u064A\u064F\u0651\u0647\u064E\u0627 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0622\u0645\u064E\u0646\u064F\u0648\u0627 \u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u0648\u064E\u0642\u064F\u0648\u0644\u064F\u0648\u0627 \u0642\u064E\u0648\u0652\u0644\u064B\u0627 \u0633\u064E\u062F\u0650\u064A\u062F\u064B\u0627 \u064A\u064F\u0635\u0652\u0644\u0650\u062D\u0652 \u0644\u064E\u0643\u064F\u0645\u0652 \u0623\u064E\u0639\u0652\u0645\u064E\u0627\u0644\u064E\u0643\u064F\u0645\u0652 \u0648\u064E\u064A\u064E\u063A\u0652\u0641\u0650\u0631\u0652 \u0644\u064E\u0643\u064F\u0645\u0652 \u0630\u064F\u0646\u064F\u0648\u0628\u064E\u0643\u064F\u0645\u0652 \u0648\u064E\u0645\u064E\u0646\u0652 \u064A\u064F\u0637\u0650\u0639\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u0648\u064E\u0631\u064E\u0633\u064F\u0648\u0644\u064E\u0647\u064F \u0641\u064E\u0642\u064E\u062F\u0652 \u0641\u064E\u0627\u0632\u064E \u0641\u064E\u0648\u0652\u0632\u064B\u0627 \u0639\u064E\u0638\u0650\u064A\u0645\u064B\u0627.

\u0623\u064E\u0645\u064E\u0651\u0627 \u0628\u064E\u0639\u0652\u062F\u064F\u060C \u0641\u064E\u0625\u0650\u0646\u064E\u0651 \u0623\u064E\u0635\u0652\u062F\u064E\u0642\u064E \u0627\u0644\u0652\u062D\u064E\u062F\u0650\u064A\u062B\u0650 \u0643\u0650\u062A\u064E\u0627\u0628\u064F \u0627\u0644\u0644\u064E\u0651\u0647\u0650\u060C \u0648\u064E\u062E\u064E\u064A\u0652\u0631\u064E \u0627\u0644\u0652\u0647\u064E\u062F\u0652\u064A\u0650 \u0647\u064E\u062F\u0652\u064A\u064F \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D \u0635\u064E\u0644\u064E\u0651\u0649 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650 \u0648\u064E\u0633\u064E\u0644\u064E\u0651\u0645\u064E\u060C \u0648\u064E\u0634\u064E\u0631\u064E\u0651 \u0627\u0644\u0623\u064F\u0645\u064F\u0648\u0631\u0650 \u0645\u064F\u062D\u0652\u062F\u064E\u062B\u064E\u0627\u062A\u064F\u0647\u064E\u0627\u060C \u0648\u064E\u0643\u064F\u0644\u064E\u0651 \u0645\u064F\u062D\u0652\u062F\u064E\u062B\u064E\u0629\u064D \u0628\u0650\u062F\u0652\u0639\u064E\u0629\u064C\u060C \u0648\u064E\u0643\u064F\u0644\u064E\u0651 \u0628\u0650\u062F\u0652\u0639\u064E\u0629\u064D \u0636\u064E\u0644\u064E\u0627\u0644\u064E\u0629\u064C\u060C \u0648\u064E\u0643\u064F\u0644\u064E\u0651 \u0636\u064E\u0644\u064E\u0627\u0644\u064E\u0629\u064D \u0641\u0650\u064A \u0627\u0644\u0646\u064E\u0651\u0627\u0631\u0650.`,
    key_verses: `1. \u0648\u064E\u062A\u064E\u0632\u064E\u0648\u064E\u0651\u062F\u064F\u0648\u0627 \u0641\u064E\u0625\u0650\u0646\u064E\u0651 \u062E\u064E\u064A\u0652\u0631\u064E \u0627\u0644\u0632\u064E\u0651\u0627\u062F\u0650 \u0627\u0644\u062A\u064E\u0651\u0642\u0652\u0648\u064E\u0649\u0670 \u0648\u064E\u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0646\u0650 \u064A\u064E\u0627 \u0623\u064F\u0648\u0644\u0650\u064A \u0627\u0644\u0652\u0623\u064E\u0644\u0652\u0628\u064E\u0627\u0628\u0650
"Berbekallah, dan sesungguhnya sebaik-baik bekal adalah takwa, dan bertakwalah kepada-Ku wahai orang-orang yang berakal." (QS. Al-Baqarah: 197)

2. \u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0642\u064E\u0627\u0644\u064F\u0648\u0627 \u0631\u064E\u0628\u064F\u0651\u0646\u064E\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u062B\u064F\u0645\u064E\u0651 \u0627\u0633\u0652\u062A\u064E\u0642\u064E\u0627\u0645\u064F\u0648\u0627 \u062A\u064E\u062A\u064E\u0646\u064E\u0632\u064E\u0651\u0644\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650\u0645\u064F \u0627\u0644\u0652\u0645\u064E\u0644\u064E\u0627\u0626\u0650\u0643\u064E\u0629\u064F \u0623\u064E\u0644\u064E\u0651\u0627 \u062A\u064E\u062E\u064E\u0627\u0641\u064F\u0648\u0627 \u0648\u064E\u0644\u064E\u0627 \u062A\u064E\u062D\u0652\u0632\u064E\u0646\u064F\u0648\u0627 \u0648\u064E\u0623\u064E\u0628\u0652\u0634\u0650\u0631\u064F\u0648\u0627 \u0628\u0650\u0627\u0644\u0652\u062C\u064E\u0646\u064E\u0651\u0629\u0650 \u0627\u0644\u064E\u0651\u062A\u0650\u064A \u0643\u064F\u0646\u062A\u064F\u0645\u0652 \u062A\u064F\u0648\u0639\u064E\u062F\u064F\u0648\u0646\u064E
"Sesungguhnya orang-orang yang berkata: 'Rabb kami ialah Allah' kemudian mereka meneguhkan pendirian mereka (istiqamah), maka malaikat akan turun kepada mereka dengan mengatakan: 'Janganlah kamu merasa takut dan janganlah kamu merasa sedih; dan bergembiralah dengan surga yang telah dijanjikan Allah kepadamu'." (QS. Fushshilat: 30)`,
    key_hadiths: `1. \u0639\u064E\u0646\u0652 \u0633\u064F\u0641\u0652\u064A\u064E\u0627\u0646\u064E \u0628\u0652\u0646\u0650 \u0639\u064E\u0628\u0652\u062F\u0650 \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0627\u0644\u062B\u064E\u0651\u0642\u064E\u0641\u0650\u064A\u0650\u0651 \u0631\u064E\u0636\u0650\u064A\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0639\u064E\u0646\u0652\u0647\u064F \u0642\u064E\u0627\u0644\u064E: \u0642\u064F\u0644\u0652\u062A\u064F: \u064A\u064E\u0627 \u0631\u064E\u0633\u064F\u0648\u0644\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u0650\u060C \u0642\u064F\u0644\u0652 \u0644\u0650\u064A \u0641\u0650\u064A \u0627\u0644\u0652\u0625\u0650\u0633\u0652\u0644\u064E\u0627\u0645\u0650 \u0642\u064E\u0648\u0652\u0644\u064B\u0627 \u0644\u064E\u0627 \u0623\u064E\u0633\u0652\u0623\u064E\u0644\u064F \u0639\u064E\u0646\u0652\u0647\u064F \u0623\u064E\u062D\u064E\u062F\u064B\u0627 \u063A\u064E\u064A\u0652\u0631\u064E\u0643\u064E. \u0642\u064E\u0627\u0644\u064E: \xAB\u0642\u064F\u0644\u0652: \u0622\u0645\u064E\u0646\u0652\u062A\u064F \u0628\u0650\u0627\u0644\u0644\u064E\u0651\u0647\u0650\u060C \u062B\u064F\u0645\u064E\u0651 \u0627\u0633\u0652\u062A\u064E\u0642\u0650\u0645\u0652\xBB
Dari Sufyan bin Abdillah Ats-Tsaqafi radhiyallahu 'anhu, ia berkata: "Wahai Rasulullah, katakanlah kepadaku satu perkataan dalam Islam yang tidak akan aku tanyakan lagi kepada seorang pun selain engkau." Beliau \uFDFA bersabda: "Katakanlah: 'Aku beriman kepada Allah', kemudian beristiqamahlah." (HR. Muslim no. 38)

2. \u0639\u064E\u0646\u0652 \u0623\u064E\u0628\u0650\u064A \u0647\u064F\u0631\u064E\u064A\u0652\u0631\u064E\u0629\u064E \u0631\u064E\u0636\u0650\u064A\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0639\u064E\u0646\u0652\u0647\u064F\u060C \u0623\u064E\u0646\u064E\u0651 \u0631\u064E\u0633\u064F\u0648\u0644\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0635\u064E\u0644\u064E\u0651\u0649 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650 \u0648\u064E\u0633\u064E\u0644\u064E\u0651\u0645\u064E \u0642\u064E\u0627\u0644\u064E: \xAB\u0633\u064E\u062F\u0650\u0651\u062F\u064F\u0648\u0627 \u0648\u064E\u0642\u064E\u0627\u0631\u0650\u0628\u064F\u0648\u0627 \u0648\u064E\u0623\u064E\u0628\u0652\u0634\u0650\u0631\u064F\u0648\u0627\u060C \u0641\u064E\u0625\u0650\u0646\u064E\u0651\u0647\u064F \u0644\u064E\u0627 \u064A\u064F\u062F\u0652\u062E\u0650\u0644\u064F \u0623\u064E\u062D\u064E\u062F\u064B\u0627 \u0627\u0644\u0652\u062C\u064E\u0646\u064E\u0651\u0629\u064E \u0639\u064E\u0645\u064E\u0644\u064F\u0647\u064F\xBB \u0642\u064E\u0627\u0644\u064F\u0648\u0627: \u0648\u064E\u0644\u064E\u0627 \u0623\u064E\u0646\u0652\u062A\u064E \u064A\u064E\u0627 \u0631\u064E\u0633\u064F\u0648\u0644\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u0650\u061F \u0642\u064E\u0627\u0644\u064E: \xAB\u0648\u064E\u0644\u064E\u0627 \u0623\u064E\u0646\u064E\u0627\u060C \u0625\u0650\u0644\u064E\u0651\u0627 \u0623\u064E\u0646\u0652 \u064A\u064E\u062A\u064E\u063A\u064E\u0645\u064E\u0651\u062F\u064E\u0646\u0650\u064A \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0628\u0650\u0645\u064E\u063A\u0652\u0641\u0650\u0631\u064E\u0629\u064D \u0648\u064E\u0631\u064E\u062D\u0652\u0645\u064E\u0629\u064D\xBB
Dari Abu Hurairah radhiyallahu 'anhu, Rasulullah \uFDFA bersabda: "Luruskanlah dan dekatilah (kesempurnaan), dan bergembiralah, karena sesungguhnya tidak ada seorang pun yang dimasukkan ke dalam surga oleh amalannya semata." Para sahabat bertanya: "Bahkan engkau pun tidak, wahai Rasulullah?" Beliau menjawab: "Bahkan aku pun tidak, melainkan karena Allah telah meliputiku dengan ampunan dan rahmat-Nya." (HR. Al-Bukhari no. 6467 dan Muslim no. 2816)`,
    outline: [
      `1. Hakikat dan Kedudukan ${cleanTheme} dalam Timbangan Syariat`,
      `2. Dalil Al-Qur'an dan As-Sunnah tentang Keagungan Tema Ini`,
      `3. Faedah dan Nasihat Salafus Shalih dalam Menjaganya`,
      `4. Langkah Nyata dan Solusi Menghadapi Godaan di Era Modern`,
      `5. Muhasabah Jiwa Menjelang Ajal Menjemput & Penutup Istighfar`
    ],
    full_content: `Ma'asyiral muslimin rahimani wa rahimakumullah,

Segala puji marilah senantiasa kita panjatkan ke hadirat Allah Tabaraka wa Ta'ala. Dzat Yang Maha Pengasih lagi Maha Penyayang, Yang telah melimpahkan nikmat Islam, nikmat iman, kesehatan badan, serta kemudahan langkah bagi kita semua untuk memenuhi panggilan-Nya menunaikan ibadah shalat Jum'at yang agung ini.

Shalawat beriringkan salam semoga senantiasa tercurah kepada uswah hasanah kita, junjungan alam Nabi Muhammad shallallahu 'alaihi wa sallam, kepada keluarga beliau yang suci, para sahabat beliau yang mulia, serta kepada segenap umat beliau yang teguh meniti sunnahnya hingga akhir zaman.

Selaku khatib, kami berwasiat kepada diri kami pribadi dan kepada segenap jamaah yang hadir di majelis penuh barakah ini: Marilah kita tingkatkan kualitas takwa kita kepada Allah Subhanahu wa Ta'ala dengan sebenar-benar takwa. Menjalankan segala perintah-Nya dengan penuh keridhaan dan keikhlasan, serta menjauhi segala bentuk larangan-Nya baik di kala sendiri maupun di tengah keramaian. Ketahuilah bahwa sebaik-baik bekal menghadap Allah kelak di Yaumil Qiyamah adalah bekal ketakwaan.

Ma'asyiral muslimin yang dirahmati Allah,

Pada kesempatan khutbah yang mulia ini, mari kita mengkaji salah satu perkara yang amat mendasar dan menentukan keselamatan hidup kita di dunia maupun akhirat, yaitu perihal: "${cleanTheme}".

Pembahasan ini bukanlah sekadar teori atau wacana yang indah di telinga, melainkan sebuah tuntutan iman yang harus hadir dalam denyut nadi kehidupan kita setiap hari.

---
POIN PERTAMA: HAKIKAT DAN KEDUDUKAN DALAM TIMBANGAN SYARIAT

Kaum muslimin yang berbahagia,
Agama Islam yang sempurna ini tidak hanya memerintahkan kita untuk memulai sebuah amal kebaikan, tetapi syariat juga menuntut kita untuk memelihara amal tersebut dengan niat yang murni dan keistiqamahan yang kokoh. 

Imam Ibnu Rajab Al-Hambali rahimahullah dalam kitabnya yang sangat berharga, Jami'ul 'Ulum wal Hikam, menjelaskan bahwa keistiqamahan dan pemurnian ibadah adalah meniti jalan yang lurus (ash-shirath al-mustaqim) tanpa condong ke kanan atau ke kiri. Hal ini mencakup ketaatan hati yang kemudian memancarkan buahnya pada ketaatan lisan dan seluruh anggota badan.

Hati adalah panglima dari seluruh raga kita. Nabi shallallahu 'alaihi wa sallam telah bersabda dalam hadits yang diriwayatkan oleh Al-Bukhari dan Muslim:
\u0623\u064E\u0644\u064E\u0627 \u0648\u064E\u0625\u0650\u0646\u064E\u0651 \u0641\u0650\u064A \u0627\u0644\u0652\u062C\u064E\u0633\u064E\u062F\u0650 \u0645\u064F\u0636\u0652\u063A\u064E\u0629\u064B \u0625\u0650\u0630\u064E\u0627 \u0635\u064E\u0644\u064E\u062D\u064E\u062A\u0652 \u0635\u064E\u0644\u064E\u062D\u064E \u0627\u0644\u0652\u062C\u064E\u0633\u064E\u062F\u064F \u0643\u064F\u0644\u064F\u0651\u0647\u064F\u060C \u0648\u064E\u0625\u0650\u0630\u064E\u0627 \u0641\u064E\u0633\u064E\u062F\u064E\u062A\u0652 \u0641\u064E\u0633\u064E\u062F\u064E \u0627\u0644\u0652\u062C\u064E\u0633\u064E\u062F\u064F \u0643\u064F\u0644\u064F\u0651\u0647\u064F\u060C \u0623\u064E\u0644\u064E\u0627 \u0648\u064E\u0647\u0650\u064A\u064E \u0627\u0644\u0652\u0642\u064E\u0644\u0652\u0628\u064F
"Ingatlah, sesungguhnya di dalam tubuh itu ada segumpal daging. Jika ia baik, maka baik pula seluruh tubuhnya. Dan jika ia rusak, maka rusak pula seluruh tubuhnya. Ketahuilah, segumpal daging itu adalah hati."

Ketika hati kita senantiasa bergantung kepada Allah, menyadari pengawasan-Nya yang tiada henti (muraqabatullah), maka seluruh urusan hidup kita akan tertata dengan penuh ketenangan dan keberkahan.

---
POIN KEDUA: BERCERMIN KEPADA PETUNJUK AL-QUR'AN DAN AS-SUNNAH

Ma'asyiral muslimin rahimani wa rahimakumullah,
Allah Subhanahu wa Ta'ala berfirman dalam surat Fushshilat ayat ke-30:
\u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0642\u064E\u0627\u0644\u064F\u0648\u0627 \u0631\u064E\u0628\u064F\u0651\u0646\u064E\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u062B\u064F\u0645\u064E\u0651 \u0627\u0633\u0652\u062A\u064E\u0642\u064E\u0627\u0645\u064F\u0648\u0627 \u062A\u064E\u062A\u064E\u0646\u064E\u0632\u064E\u0651\u0644\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650\u0645\u064F \u0627\u0644\u0652\u0645\u064E\u0644\u064E\u0627\u0626\u0650\u0643\u064E\u0629\u064F \u0623\u064E\u0644\u064E\u0651\u0627 \u062A\u064E\u062E\u064E\u0627\u0641\u064F\u0648\u0627 \u0648\u064E\u0644\u064E\u0627 \u062A\u064E\u062D\u0652\u0632\u064E\u0646\u064F\u0648\u0627 \u0648\u064E\u0623\u064E\u0628\u0652\u0634\u0650\u0631\u064F\u0648\u0627 \u0628\u0650\u0627\u0644\u0652\u062C\u064E\u0646\u064E\u0651\u0629\u0650 \u0627\u0644\u064E\u0651\u062A\u0650\u064A \u0643\u064F\u0646\u062A\u064F\u0645\u0652 \u062A\u064F\u0648\u0639\u064E\u062F\u064F\u0648\u0646\u064E
"Sesungguhnya orang-orang yang berkata: 'Rabb kami ialah Allah' kemudian mereka meneguhkan pendirian mereka (istiqamah), maka malaikat akan turun kepada mereka dengan mengatakan: 'Janganlah kamu merasa takut dan janganlah kamu merasa sedih; dan bergembiralah dengan surga yang telah dijanjikan Allah kepadamu'."

Para mufassir seperti Al-Hafizh Ibnu Katsir rahimahullah menjelaskan bahwa malaikat akan turun memberikan kabar gembira ini terutama pada saat-saat paling genting dalam hidup manusia: yaitu ketika sakaratul maut, ketika berada di alam kubur yang sepi, dan ketika dibangkitkan pada hari kiamat. 

Malaikat berbisik menenangkan hati orang-orang beriman: "Janganlah kalian takut menghadapi apa yang ada di depan kalian berupa alam akhirat, dan janganlah bersedih atas apa yang kalian tinggalkan di dunia berupa keluarga dan harta bendamu, karena Allah yang akan menjaganya." Betapa dahsyatnya anugerah ini bagi seorang hamba yang menjaga prinsip agamanya!

---
POIN KETIGA: MENELADANI KETEGASAN DAN KELEMBUTAN SALAFUS SHALIH

Kaum muslimin yang dirahmati Allah,
Para sahabat Nabi radhiyallahu 'anhum dan ulama salaf terdahulu adalah cermin terbaik dalam mengamalkan ajaran ini. Khalifah Abu Bakar Ash-Shiddiq radhiyallahu 'anhu ketika ditanya mengenai makna ayat istiqamah, beliau menjawab:
"Yaitu mereka yang tidak menyekutukan Allah dengan sesuatu apa pun, baik dalam rasa takut, harap, maupun kecintaan."

Sedangkan Amirul Mukminin Umar bin Al-Khattab radhiyallahu 'anhu menegaskan:
"Istiqamah adalah engkau lurus di atas perintah dan larangan, dan tidak berkelit atau beralasan seperti musang yang licik."

Banyak di antara manusia hari ini yang mudah terombang-ambing oleh arus zaman. Pagi hari beriman, sore hari sudah tergelincir dalam kemaksiatan. Menampakkan keshalihan di hadapan manusia, namun ketika bersendirian di kamar bersama layar gawai pintarnya, ia berani menerobos batas-batas yang diharamkan Allah. 

Inilah fitnah besar di zaman kita. Ketaatan menuntut kesabaran, dan meninggalkan syahwat yang haram menuntut pengorbanan jiwa yang sungguh-sungguh (mujahadatun nafs).

---
POIN KEEMPAT: TIGA LANGKAH PRAKTIS MEWUJUDKANNYA DI ERA MODERN

Jamaah shalat Jum'at yang dimuliakan Allah,
Bagaimanakah kiat praktis agar kita mampu mewujudkan ${cleanTheme} dalam keseharian kita? Para ulama merumuskan sedikitnya tiga benteng pertahanan:

1. Menjaga Majelis Ilmu Syar'i dan Membaca Al-Qur'an:
Ilmu adalah pelita yang menerangi jalan. Hati yang jarang disiram dengan ayat Al-Qur'an dan mutiara hadits shahih akan mengering dan mengeras. Luangkan waktu setiap hari untuk berinteraksi dengan Kalamullah dan hadir di halaqah ilmu para asatidz terpercaya.

2. Memilih Sahabat dan Lingkungan yang Shalih:
Rasulullah \uFDFA bersabda: "Seseorang itu berada di atas agama teman dekatnya, maka hendaklah salah seorang di antara kalian memperhatikan siapa yang menjadi sahabat karibnya." (HR. Abu Dawud dan At-Tirmidzi). Lingkungan yang baik akan senantiasa mengingatkan kita tatkala khilaf dan menguatkan tekad tatkala futur.

3. Senantiasa Memperbanyak Doa Keteguhan Hati:
Di antara doa yang paling sering dibaca oleh Rasulullah shallallahu 'alaihi wa sallam adalah:
\u064A\u064E\u0627 \u0645\u064F\u0642\u064E\u0644\u0650\u0651\u0628\u064E \u0627\u0644\u0652\u0642\u064F\u0644\u064F\u0648\u0628\u0650 \u062B\u064E\u0628\u0650\u0651\u062A\u0652 \u0642\u064E\u0644\u0652\u0628\u0650\u064A \u0639\u064E\u0644\u064E\u0649 \u062F\u0650\u064A\u0646\u0650\u0643\u064E
"Wahai Dzat yang membolak-balikkan hati, teguhkanlah hatiku di atas agama-Mu." (HR. At-Tirmidzi).

---
MUHASABAH & PENUTUP KHUTBAH PERTAMA

Ma'asyiral muslimin rahimani wa rahimakumullah,
Dunia ini hanyalah tempat persinggahan sementara. Berapa banyak kawan, kerabat, dan saudara kita yang pada Jum'at lalu masih bersama kita, namun hari ini telah berbaring kaku di bawah gundukan tanah, menanti pengadilan Allah Subhanahu wa Ta'ala. 

Kematian tidak pernah meminta izin kepada siapa pun. Ia tidak memandang usia muda atau tua, sehat atau sakit. Maka selagi nafas masih berhembus dan pintu tobat masih terbuka lebar, mari kita perbaiki hubungan kita dengan Allah dan sesama manusia.

\u0623\u064E\u0642\u064F\u0648\u0644\u064F \u0642\u064E\u0648\u0652\u0644\u0650\u064A \u0647\u064E\u0630\u064E\u0627\u060C \u0648\u064E\u0623\u064E\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u064F \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u0627\u0644\u0652\u0639\u064E\u0638\u0650\u064A\u0645\u064E \u0644\u0650\u064A \u0648\u064E\u0644\u064E\u0643\u064F\u0645\u0652 \u0648\u064E\u0644\u0650\u0633\u064E\u0627\u0626\u0650\u0631\u0650 \u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E \u0645\u0650\u0646\u0652 \u0643\u064F\u0644\u0651\u0650 \u0630\u064E\u0646\u0652\u0628\u064D\u060C \u0641\u064E\u0627\u0633\u0652\u062A\u064E\u063A\u0652\u0641\u0650\u0631\u064F\u0648\u0647\u064F \u0625\u0650\u0646\u0651\u064E\u0647\u064F \u0647\u064F\u0648\u064E \u0627\u0644\u0652\u063A\u064E\u0641\u064F\u0648\u0631\u064F \u0627\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u064F.`,
    khutbah_dua: `\u0627\u0644\u0652\u062D\u064E\u0645\u0652\u062F\u064F \u0644\u0650\u0644\u064E\u0651\u0647\u0650 \u062D\u064E\u0645\u0652\u062F\u064B\u0627 \u0643\u064E\u062B\u0650\u064A\u0631\u064B\u0627 \u0637\u064E\u064A\u0650\u0651\u0628\u064B\u0627 \u0645\u064F\u0628\u064E\u0627\u0631\u064E\u0643\u064B\u0627 \u0641\u0650\u064A\u0647\u0650 \u0643\u064E\u0645\u064E\u0627 \u064A\u064F\u062D\u0650\u0628\u064F\u0651 \u0631\u064E\u0628\u064F\u0651\u0646\u064E\u0627 \u0648\u064E\u064A\u064E\u0631\u0652\u0636\u064E\u0649\u060C \u0648\u064E\u0623\u064E\u0634\u0652\u0647\u064E\u062F\u064F \u0623\u064E\u0646\u0652 \u0644\u064E\u0627 \u0625\u0650\u0644\u064E\u0647\u064E \u0625\u0650\u0644\u064E\u0651\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064F \u0648\u064E\u062D\u0652\u062F\u064E\u0647\u064F \u0644\u064E\u0627 \u0634\u064E\u0631\u0650\u064A\u0643\u064E \u0644\u064E\u0647\u064F\u060C \u0648\u064E\u0623\u064E\u0634\u0652\u0647\u064E\u062F\u064F \u0623\u064E\u0646\u064E\u0651 \u0646\u064E\u0628\u0650\u064A\u064E\u0651\u0646\u064E\u0627 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064B\u0627 \u0639\u064E\u0628\u0652\u062F\u064F\u0647\u064F \u0648\u064E\u0631\u064E\u0633\u064F\u0648\u0644\u064F\u0647\u064F\u060C \u0635\u064E\u0644\u064E\u0648\u064E\u0627\u062A\u064F \u0627\u0644\u0644\u064E\u0651\u0647\u0650 \u0648\u064E\u0633\u064E\u0644\u064E\u0627\u0645\u064F\u0647\u064F \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650 \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650\u0647\u0650 \u0648\u064E\u0635\u064E\u062D\u0652\u0628\u0650\u0647\u0650 \u0648\u064E\u0645\u064E\u0646\u0652 \u0633\u064E\u0627\u0631\u064E \u0639\u064E\u0644\u064E\u0649 \u0646\u064E\u0647\u0652\u062C\u0650\u0647\u0650 \u0625\u0650\u0644\u064E\u0649 \u064A\u064E\u0648\u0652\u0645\u0650 \u0627\u0644\u062F\u0650\u0651\u064A\u0646\u0650.

\u0623\u064E\u0645\u064E\u0651\u0627 \u0628\u064E\u0639\u0652\u062F\u064F:
\u0641\u064E\u064A\u064E\u0627 \u0639\u0650\u0628\u064E\u0627\u062F\u064E \u0627\u0644\u0644\u064E\u0651\u0647\u0650\u060C \u0627\u062A\u064E\u0651\u0642\u064F\u0648\u0627 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u062D\u064E\u0642\u064E\u0651 \u0627\u0644\u062A\u064E\u0651\u0642\u0652\u0648\u064E\u0649\u060C \u0648\u064E\u0627\u0639\u0652\u0644\u064E\u0645\u064F\u0648\u0627 \u0623\u064E\u0646\u064E\u0651 \u0623\u064E\u062C\u0652\u0633\u064E\u0627\u062F\u064E\u0646\u064E\u0627 \u0639\u064E\u0644\u064E\u0649 \u0627\u0644\u0646\u064E\u0651\u0627\u0631\u0650 \u0644\u064E\u0627 \u062A\u064E\u0642\u0652\u0648\u064E\u0649.

Ma'asyiral muslimin rahimani wa rahimakumullah,

Sebagai kesimpulan dan oleh-oleh amalan dari khutbah kita hari ini, ada tiga perkara mendesak yang perlu segera kita lakukan begitu melangkahkan kaki keluar dari masjid yang mulia ini:

Pertama: Perbaharuilah taubat kita kepada Allah dengan taubat nasuha. Tinggalkan kemaksiatan yang masih membelenggu diri kita, bertekadlah untuk tidak mengulanginya, dan kembalikan hak-hak orang lain jika ada kezhaliman yang pernah kita perbuat.

Kedua: Perbaikilah shalat lima waktu kita tepat pada waktunya dan berjamaah di masjid bagi kaum laki-laki. Karena shalat adalah tiang agama dan benteng utama dari perbuatan keji serta mungkar.

Ketiga: Rawatlah keikhlasan niat dalam setiap helaan nafas, baik saat menuntut ilmu, mendidik keluarga di rumah, mencari nafkah halal, maupun berdakwah di tengah masyarakat.

Ketahuilah, sesungguhnya Allah Ta'ala telah memerintahkan kita dengan suatu perintah yang agung, yaitu bershalawat kepada Nabi-Nya yang mulia:
\u0625\u0650\u0646\u064E\u0651 \u0627\u0644\u0644\u064E\u0651\u0647\u064E \u0648\u064E\u0645\u064E\u0644\u064E\u0627\u0626\u0650\u0643\u064E\u062A\u064E\u0647\u064F \u064A\u064F\u0635\u064E\u0644\u064F\u0651\u0648\u0646\u064E \u0639\u064E\u0644\u064E\u0649 \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u0650\u0651 \u064A\u064E\u0627 \u0623\u064E\u064A\u064F\u0651\u0647\u064E\u0627 \u0627\u0644\u064E\u0651\u0630\u0650\u064A\u0646\u064E \u0622\u0645\u064E\u0646\u064F\u0648\u0627 \u0635\u064E\u0644\u064F\u0651\u0648\u0627 \u0639\u064E\u0644\u064E\u064A\u0652\u0647\u0650 \u0648\u064E\u0633\u064E\u0644\u0650\u0651\u0645\u064F\u0648\u0627 \u062A\u064E\u0633\u0652\u0644\u0650\u064A\u0645\u064B\u0627

\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0635\u064E\u0644\u0650\u0651 \u0639\u064E\u0644\u064E\u0649 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D\u060C \u0643\u064E\u0645\u064E\u0627 \u0635\u064E\u0644\u064E\u0651\u064A\u0652\u062A\u064E \u0639\u064E\u0644\u064E\u0649 \u0625\u0650\u0628\u0652\u0631\u064E\u0627\u0647\u0650\u064A\u0645\u064E \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650 \u0625\u0650\u0628\u0652\u0631\u064E\u0627\u0647\u0650\u064A\u0645\u064E\u060C \u0625\u0650\u0646\u064E\u0651\u0643\u064E \u062D\u064E\u0645\u0650\u064A\u062F\u064C \u0645\u064E\u062C\u0650\u064A\u062F\u064C. \u0648\u064E\u0628\u064E\u0627\u0631\u0650\u0643\u0652 \u0639\u064E\u0644\u064E\u0649 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650 \u0645\u064F\u062D\u064E\u0645\u064E\u0651\u062F\u064D\u060C \u0643\u064E\u0645\u064E\u0627 \u0628\u064E\u0627\u0631\u064E\u0643\u0652\u062A\u064E \u0639\u064E\u0644\u064E\u0649 \u0625\u0650\u0628\u0652\u0631\u064E\u0627\u0647\u0650\u064A\u0645\u064E \u0648\u064E\u0639\u064E\u0644\u064E\u0649 \u0622\u0644\u0650 \u0625\u0650\u0628\u0652\u0631\u064E\u0627\u0647\u0650\u064A\u0645\u064E\u060C \u0625\u0650\u0646\u064E\u0651\u0643\u064E \u062D\u064E\u0645\u0650\u064A\u062F\u064C \u0645\u064E\u062C\u0650\u064A\u062F\u064C.

\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0627\u063A\u0652\u0641\u0650\u0631\u0652 \u0644\u0650\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u064E\u0627\u062A\u0650\u060C \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0624\u0652\u0645\u0650\u0646\u0650\u064A\u0646\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0624\u0652\u0645\u0650\u0646\u064E\u0627\u062A\u0650\u060C \u0627\u0644\u0623\u064E\u062D\u0652\u064A\u064E\u0627\u0621\u0650 \u0645\u0650\u0646\u0652\u0647\u064F\u0645\u0652 \u0648\u064E\u0627\u0644\u0623\u064E\u0645\u0652\u0648\u064E\u0627\u062A\u0650\u060C \u0625\u0650\u0646\u064E\u0651\u0643\u064E \u0633\u064E\u0645\u0650\u064A\u0639\u064C \u0642\u064E\u0631\u0650\u064A\u0628\u064C \u0645\u064F\u062C\u0650\u064A\u0628\u064F \u0627\u0644\u062F\u064E\u0651\u0639\u064E\u0648\u064E\u0627\u062A\u0650\u060C \u064A\u064E\u0627 \u0642\u064E\u0627\u0636\u0650\u064A\u064E \u0627\u0644\u0652\u062D\u064E\u0627\u062C\u064E\u0627\u062A\u0650.

\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0623\u064E\u0639\u0650\u0632\u064E\u0651 \u0627\u0644\u0652\u0625\u0650\u0633\u0652\u0644\u064E\u0627\u0645\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E\u060C \u0648\u064E\u0623\u064E\u0630\u0650\u0644\u064E\u0651 \u0627\u0644\u0634\u0650\u0651\u0631\u0652\u0643\u064E \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0634\u0652\u0631\u0650\u0643\u0650\u064A\u0646\u064E\u060C \u0648\u064E\u0627\u0646\u0652\u0635\u064F\u0631\u0652 \u0639\u0650\u0628\u064E\u0627\u062F\u064E\u0643\u064E \u0627\u0644\u0652\u0645\u064F\u0648\u064E\u062D\u0650\u0651\u062F\u0650\u064A\u0646\u064E.
\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0625\u0650\u0646\u064E\u0651\u0627 \u0646\u064E\u0633\u0652\u0623\u064E\u0644\u064F\u0643\u064E \u0627\u0644\u0652\u0647\u064F\u062F\u064E\u0649 \u0648\u064E\u0627\u0644\u062A\u064F\u0651\u0642\u064E\u0649 \u0648\u064E\u0627\u0644\u0652\u0639\u064E\u0641\u064E\u0627\u0641\u064E \u0648\u064E\u0627\u0644\u0652\u063A\u0650\u0646\u064E\u0649.
\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u062D\u064E\u0628\u0650\u0651\u0628\u0652 \u0625\u0650\u0644\u064E\u064A\u0652\u0646\u064E\u0627 \u0627\u0644\u0652\u0625\u0650\u064A\u0645\u064E\u0627\u0646\u064E \u0648\u064E\u0632\u064E\u064A\u0650\u0651\u0646\u0652\u0647\u064F \u0641\u0650\u064A \u0642\u064F\u0644\u064F\u0648\u0628\u0650\u0646\u064E\u0627\u060C \u0648\u064E\u0643\u064E\u0631\u0650\u0651\u0647\u0652 \u0625\u0650\u0644\u064E\u064A\u0652\u0646\u064E\u0627 \u0627\u0644\u0652\u0643\u064F\u0641\u0652\u0631\u064E \u0648\u064E\u0627\u0644\u0652\u0641\u064F\u0633\u064F\u0648\u0642\u064E \u0648\u064E\u0627\u0644\u0652\u0639\u0650\u0635\u0652\u064A\u064E\u0627\u0646\u064E\u060C \u0648\u064E\u0627\u062C\u0652\u0639\u064E\u0644\u0652\u0646\u064E\u0627 \u0645\u0650\u0646\u064E \u0627\u0644\u0631\u064E\u0651\u0627\u0634\u0650\u062F\u0650\u064A\u0646\u064E.

\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0623\u064E\u0644\u0650\u0651\u0641\u0652 \u0628\u064E\u064A\u0652\u0646\u064E \u0642\u064F\u0644\u064F\u0648\u0628\u0650 \u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E\u060C \u0648\u064E\u0623\u064E\u0635\u0652\u0644\u0650\u062D\u0652 \u0630\u064E\u0627\u062A\u064E \u0628\u064E\u064A\u0652\u0646\u0650\u0647\u0650\u0645\u0652\u060C \u0648\u064E\u0627\u0647\u0652\u062F\u0650\u0647\u0650\u0645\u0652 \u0633\u064F\u0628\u064F\u0644\u064E \u0627\u0644\u0633\u064E\u0651\u0644\u064E\u0627\u0645\u0650.
\u0627\u0644\u0644\u064E\u0651\u0647\u064F\u0645\u064E\u0651 \u0627\u062C\u0652\u0639\u064E\u0644\u0652 \u0628\u064E\u0644\u0652\u062F\u064E\u062A\u064E\u0646\u064E\u0627 \u0647\u064E\u0630\u0650\u0647\u0650 \u0628\u064E\u0644\u0652\u062F\u064E\u0629\u064B \u0622\u0645\u0650\u0646\u064E\u0629\u064B \u0645\u064F\u0637\u0652\u0645\u064E\u0626\u0650\u0646\u064E\u0651\u0629\u064B\u060C \u0633\u064E\u062E\u064E\u0627\u0621\u064B \u0631\u064E\u062E\u064E\u0627\u0621\u064B\u060C \u0648\u064E\u0633\u064E\u0627\u0626\u0650\u0631\u064E \u0628\u0650\u0644\u064E\u0627\u062F\u0650 \u0627\u0644\u0652\u0645\u064F\u0633\u0652\u0644\u0650\u0645\u0650\u064A\u0646\u064E.

\u0631\u064E\u0628\u064E\u0651\u0646\u064E\u0627 \u0638\u064E\u0644\u064E\u0645\u0652\u0646\u064E\u0627 \u0623\u064E\u0646\u0652\u0641\u064F\u0633\u064E\u0646\u064E\u0627 \u0648\u064E\u0625\u0650\u0646\u0652 \u0644\u064E\u0645\u0652 \u062A\u064E\u063A\u0652\u0641\u0650\u0631\u0652 \u0644\u064E\u0646\u064E\u0627 \u0648\u064E\u062A\u064E\u0631\u0652\u062D\u064E\u0645\u0652\u0646\u064E\u0627 \u0644\u064E\u0646\u064E\u0643\u064F\u0648\u0646\u064E\u0646\u064E\u0651 \u0645\u0650\u0646\u064E \u0627\u0644\u0652\u062E\u064E\u0627\u0633\u0650\u0631\u0650\u064A\u0646\u064E.
\u0631\u064E\u0628\u064E\u0651\u0646\u064E\u0627 \u0647\u064E\u0628\u0652 \u0644\u064E\u0646\u064E\u0627 \u0645\u0650\u0646\u0652 \u0623\u064E\u0632\u0652\u0648\u064E\u0627\u062C\u0650\u0646\u064E\u0627 \u0648\u064E\u0630\u064F\u0631\u0650\u0651\u064A\u064E\u0651\u0627\u062A\u0650\u0646\u064E\u0627 \u0642\u064F\u0631\u064E\u0651\u0629\u064E \u0623\u064E\u0639\u0652\u064A\u064F\u0646\u064D \u0648\u064E\u0627\u062C\u0652\u0639\u064E\u0644\u0652\u0646\u064E\u0627 \u0644\u0650\u0644\u0652\u0645\u064F\u062A\u064E\u0651\u0642\u0650\u064A\u0646\u064E \u0625\u0650\u0645\u064E\u0627\u0645\u064B\u0627.
\u0631\u064E\u0628\u064E\u0651\u0646\u064E\u0627 \u0622\u062A\u0650\u0646\u064E\u0627 \u0641\u0650\u064A \u0627\u0644\u062F\u0651\u064F\u0646\u0652\u064A\u064E\u0627 \u062D\u064E\u0633\u064E\u0646\u064E\u0629\u064B \u0648\u064E\u0641\u0650\u064A \u0627\u0644\u0622\u062E\u0650\u0631\u064E\u0629\u0650 \u062D\u064E\u0633\u064E\u0646\u064E\u0629\u064B \u0648\u064E\u0642\u0650\u0646\u064E\u0627 \u0639\u064E\u0630\u064E\u0627\u0628\u064E \u0627\u0644\u0646\u0651\u064E\u0627\u0631\u0650.

\u0639\u0650\u0628\u064E\u0627\u062F\u064E \u0627\u0644\u0644\u0651\u064E\u0647\u0650\u060C \u0625\u0650\u0646\u0651\u064E \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u064A\u064E\u0623\u0652\u0645\u064F\u0631\u064F \u0628\u0650\u0627\u0644\u0652\u0639\u064E\u062F\u0652\u0644\u0650 \u0648\u064E\u0627\u0644\u0625\u0650\u062D\u0652\u0633\u064E\u0627\u0646\u0650 \u0648\u064E\u0625\u0650\u064A\u062A\u064E\u0627\u0621\u0650 \u0630\u0650\u064A \u0627\u0644\u0652\u0642\u064F\u0631\u0652\u0628\u064E\u0649 \u0648\u064E\u064A\u064E\u0646\u0652\u0647\u064E\u0649 \u0639\u064E\u0646\u0650 \u0627\u0644\u0652\u0641\u064E\u062D\u0652\u0634\u064E\u0627\u0621\u0650 \u0648\u064E\u0627\u0644\u0652\u0645\u064F\u0646\u0652\u0643\u064E\u0631\u0650 \u0648\u064E\u0627\u0644\u0652\u0628\u064E\u063A\u0652\u064A\u0650 \u064A\u064E\u0639\u0650\u0638\u064F\u0643\u064F\u0645\u0652 \u0644\u064E\u0639\u064E\u0644\u0651\u064E\u0643\u064F\u0645\u0652 \u062A\u064E\u0630\u064E\u0643\u0651\u064E\u0631\u064F\u0648\u0646\u064E.
\u0641\u064E\u0627\u0630\u0652\u0643\u064F\u0631\u064F\u0648\u0627 \u0627\u0644\u0644\u0651\u064E\u0647\u064E \u0627\u0644\u0652\u0639\u064E\u0638\u0650\u064A\u0645\u064E \u064A\u064E\u0630\u0652\u0643\u064F\u0631\u0652\u0643\u064F\u0645\u0652\u060C \u0648\u064E\u0627\u0634\u0652\u0643\u064F\u0631\u064F\u0648\u0647\u064F \u0639\u064E\u0644\u064E\u0649 \u0646\u0650\u0639\u064E\u0645\u0650\u0647\u0650 \u064A\u064E\u0632\u0650\u062F\u0652\u0643\u064F\u0645\u0652\u060C \u0648\u064E\u0644\u064E\u0630\u0650\u0643\u0652\u0631\u064F \u0627\u0644\u0644\u0651\u064E\u0647\u0650 \u0623\u064E\u0643\u0652\u0628\u064E\u0631\u064F\u060C \u0648\u064E\u0627\u0644\u0644\u0651\u064E\u0647\u064F \u064A\u064E\u0639\u0652\u0644\u064E\u0645\u064F \u0645\u064E\u0627 \u062A\u064E\u0635\u0652\u0646\u064E\u0639\u064F\u0648\u0646\u064E.

\u0623\u064E\u0642\u0650\u064A\u0645\u064F\u0648\u0627 \u0627\u0644\u0635\u064E\u0651\u0644\u064E\u0627\u0629\u064E.`,
    notes: `Khutbah ini disusun dengan memadukan gaya penulisan ilmiah Salafiyyah Rumaysho.com & AbuZakariyaSutrisno.com. 
Tips Khatib:
- Berikan jeda sejenak saat menyapa jamaah agar perhatian terpusat.
- Lafalkan ayat Al-Qur'an dan Hadits dengan tartil dan tajwid yang jelas.
- Saat khutbah kedua, fokuskan pada amalan praktis dan khusyuklah saat memimpin doa ampunan.`,
    tags: ["Khutbah Jumat", "Rumaysho", "Abu Zakariya", "Istiqamah", "Sunnah", "Tazkiyatun Nufus"],
    estimated_word_count: 1750
  };
}
function parseDateToIso(raw) {
  if (!raw) return void 0;
  const clean = raw.trim();
  const numMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (numMatch) {
    const day = numMatch[1].padStart(2, "0");
    const month = numMatch[2].padStart(2, "0");
    let year = numMatch[3];
    if (year.length === 2) year = "20" + year;
    return `${year}-${month}-${day}`;
  }
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return clean;
  const monthMap = {
    jan: "01",
    januari: "01",
    feb: "02",
    februari: "02",
    mar: "03",
    maret: "03",
    apr: "04",
    april: "04",
    mei: "05",
    may: "05",
    jun: "06",
    juni: "06",
    jul: "07",
    juli: "07",
    agu: "08",
    agustus: "08",
    ags: "08",
    aug: "08",
    sep: "09",
    september: "09",
    okt: "10",
    oktober: "10",
    oct: "10",
    nov: "11",
    november: "11",
    des: "12",
    desember: "12",
    dec: "12"
  };
  const wordMatch = clean.match(/^(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{2,4}))?$/);
  if (wordMatch) {
    const day = wordMatch[1].padStart(2, "0");
    const mStr = wordMatch[2].toLowerCase();
    let year = wordMatch[3] || (/* @__PURE__ */ new Date()).getFullYear().toString();
    if (year.length === 2) year = "20" + year;
    const mNum = monthMap[mStr] || monthMap[mStr.slice(0, 3)];
    if (mNum) {
      return `${year}-${mNum}-${day}`;
    }
  }
  return void 0;
}
function parseIndonesianCellularSms(rawText, sender = "") {
  const text = (rawText || "").trim();
  const lower = text.toLowerCase();
  const senderLower = (sender || "").toLowerCase();
  let quotaGb;
  let quotaBonusGb;
  let pulsaAmount;
  let pulsaActiveUntil;
  let packageExpiredAt;
  let packageName;
  let detectedProvider;
  let slotGuess;
  if (senderLower.includes("by.u") || lower.includes("by.u") || lower.includes("bikin kumat") || lower.includes("yang bikin")) {
    detectedProvider = "By.U";
  } else if (senderLower.includes("telkomsel") || senderLower === "363" || senderLower === "888" || senderLower === "999" || lower.includes("telkomsel") || lower.includes("mytelkomsel") || lower.includes("internetmax") || lower.includes("simpati") || lower.includes("kartu as")) {
    detectedProvider = "Telkomsel";
  } else if (senderLower.includes("indosat") || senderLower.includes("im3") || senderLower.includes("ooredoo") || lower.includes("indosat") || lower.includes("freedom internet") || lower.includes("myim3")) {
    detectedProvider = "Indosat Ooredoo";
  } else if (senderLower.includes("xl") || senderLower === "123" || senderLower === "817" || lower.includes("xl axiata") || lower.includes("myxl") || lower.includes("xtra combo")) {
    detectedProvider = "XL Axiata";
  } else if (senderLower.includes("axis") || senderLower === "838" || lower.includes("axisnet") || lower.includes("bronet")) {
    detectedProvider = "Axis";
  } else if (senderLower.includes("tri") || senderLower === "234" || senderLower === "3" || lower.includes("tri indonesia") || lower.includes("bima+")) {
    detectedProvider = "Tri";
  } else if (senderLower.includes("smartfren") || senderLower === "995" || lower.includes("smartfren")) {
    detectedProvider = "Smartfren";
  }
  if (/\b(?:sim|slot)\s*1\b/i.test(lower)) {
    slotGuess = "slot_1";
  } else if (/\b(?:sim|slot)\s*2\b/i.test(lower)) {
    slotGuess = "slot_2";
  }
  const pulsaRegexes = [
    /(?:sisa\s+)?pulsa\s*(?:anda|kamu)?\s*(?:saat\s*ini)?\s*(?:adalah|sebesar|:)?\s*(?:rp\.?|idr)?\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,7})/i,
    /(?:rp\.?|idr)\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,7})\s*(?:sisa\s+pulsa|pulsa)/i,
    /pulsa\s*:?\s*([0-9]+)/i
  ];
  for (const rgx of pulsaRegexes) {
    const match = text.match(rgx);
    if (match && match[1]) {
      const rawNum = match[1].replace(/\./g, "").replace(/,/g, "");
      const parsedNum = parseInt(rawNum, 10);
      if (!isNaN(parsedNum) && parsedNum >= 0 && parsedNum <= 1e7) {
        pulsaAmount = parsedNum;
        break;
      }
    }
  }
  const quotaRegexes = [
    /(?:sisa\s+)?(?:kuota|data)\s*(?:internet|utama|flash|regular|kamu|anda)?\s*(?:adalah|:)?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i,
    /([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:internet|kuota utama|flash|data|reguler)/i,
    /([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:s\.?d|berlaku|aktif|s\/d)/i,
    /kuota\s*:?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i,
    /(?:kuota|data)\s*:?\s*([0-9]+(?:[.,][0-9]+)?)/i
  ];
  for (const rgx of quotaRegexes) {
    const match = text.match(rgx);
    if (match && match[1]) {
      const numStr = match[1].replace(",", ".");
      const unit = (match[2] || "gb").toLowerCase();
      let val = parseFloat(numStr);
      if (!isNaN(val) && val >= 0) {
        if (unit === "mb") {
          val = Math.round(val / 1024 * 10) / 10;
        } else {
          val = Math.round(val * 10) / 10;
        }
        quotaGb = val;
        break;
      }
    }
  }
  const bonusMatch = text.match(/(?:bonus|nonton|lokal|apps|aplikasi|malam)\s*(?:kuota|data)?\s*:?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i) || text.match(/([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:bonus|nonton|lokal|apps)/i);
  if (bonusMatch && bonusMatch[1]) {
    const numStr = bonusMatch[1].replace(",", ".");
    const unit = (bonusMatch[2] || "gb").toLowerCase();
    let val = parseFloat(numStr);
    if (!isNaN(val) && val >= 0) {
      if (unit === "mb") val = Math.round(val / 1024 * 10) / 10;
      else val = Math.round(val * 10) / 10;
      quotaBonusGb = val;
    }
  }
  const dateMatches = Array.from(
    text.matchAll(
      /(?:s\.?d|s\/d|berlaku\s+s\.?d|berlaku\s+sampai|aktif\s+s\.?d|aktif\s+sampai)\s*:?\s*([0-9]{1,2}[/-][0-9]{1,2}[/-][0-9]{2,4}|[0-9]{1,2}\s+[a-zA-Z]+\s+[0-9]{2,4})/gi
    )
  );
  const foundDates = [];
  for (const m of dateMatches) {
    const parsedIso = parseDateToIso(m[1]);
    if (parsedIso) {
      foundDates.push(parsedIso);
    }
  }
  if (foundDates.length === 1) {
    if (quotaGb !== void 0) {
      packageExpiredAt = foundDates[0];
    } else {
      pulsaActiveUntil = foundDates[0];
    }
  } else if (foundDates.length >= 2) {
    packageExpiredAt = foundDates[0];
    pulsaActiveUntil = foundDates[1];
  }
  if (lower.includes("internetmax") || lower.includes("internet max")) {
    packageName = "Internet MAX";
  } else if (lower.includes("bikin kumat") || lower.includes("yang bikin kumat")) {
    packageName = "Yang Bikin Kumat";
  } else if (lower.includes("freedom internet")) {
    packageName = "Freedom Internet";
  } else if (lower.includes("xtra combo flex") || lower.includes("xtra combo")) {
    packageName = "Xtra Combo Flex";
  } else if (lower.includes("bronet")) {
    packageName = "BRONET 24 Jam";
  }
  const isRecognized = quotaGb !== void 0 || pulsaAmount !== void 0;
  return {
    quotaGb,
    quotaBonusGb,
    pulsaAmount,
    pulsaActiveUntil,
    packageExpiredAt,
    packageName,
    detectedProvider,
    slotGuess,
    rawText: text,
    sender,
    isRecognized
  };
}
async function handleIncomingCellularSmsWebhook(payload) {
  const rawText = (payload.message || payload.text || payload.body || payload.content || payload.sms_body || "").trim();
  const sender = (payload.sender || payload.from || "").trim();
  const simSlotRaw = payload.sim_slot !== void 0 ? payload.sim_slot : payload.slot !== void 0 ? payload.slot : payload.sim;
  const cardIdOverride = payload.card_id;
  if (!rawText) {
    return { success: false, message: "Teks SMS tidak boleh kosong" };
  }
  const parsed = parseIndonesianCellularSms(rawText, sender);
  let slotTypeTarget;
  if (simSlotRaw !== void 0 && simSlotRaw !== "") {
    const s = String(simSlotRaw).toLowerCase();
    if (s === "1" || s === "slot1" || s === "slot_1" || s === "sim1" || s === "sim 1") {
      slotTypeTarget = "slot_1";
    } else if (s === "2" || s === "slot2" || s === "slot_2" || s === "sim2" || s === "sim 2") {
      slotTypeTarget = "slot_2";
    }
  }
  if (!slotTypeTarget && parsed.slotGuess) {
    slotTypeTarget = parsed.slotGuess;
  }
  let cards = [];
  if (supabaseServerClient) {
    try {
      const { data: noteRow } = await supabaseServerClient.from("notes").select("content").eq("id", "mobile_networks_data_v1").single();
      if (noteRow && noteRow.content) {
        cards = JSON.parse(noteRow.content);
      }
    } catch (e) {
      console.warn("Note fetch notice in SMS webhook:", e);
    }
  }
  if (!Array.isArray(cards) || cards.length === 0) {
    cards = [
      {
        id: "sim_1_telkomsel_utama",
        label: "SIM 1 Utama (Personal & Asatidz)",
        slot_type: "slot_1",
        provider: "Telkomsel",
        phone_number: "0822-4713-4797",
        is_primary_data: true,
        status: "active",
        pulsa_amount: 35e3,
        pulsa_active_until: "2026-11-28",
        quota_main_remaining_gb: 21.4,
        quota_main_total_gb: 30,
        package_name: "Internet MAX",
        package_expired_at: "2026-11-15",
        last_checked_at: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "sim_2_byu_cadangan",
        label: "SIM 2 Kuota Santri & Cadangan",
        slot_type: "slot_2",
        provider: "By.U",
        phone_number: "0851-5678-1234",
        is_primary_data: false,
        status: "active",
        pulsa_amount: 15e3,
        pulsa_active_until: "2027-01-01",
        quota_main_remaining_gb: 34.2,
        quota_main_total_gb: 50,
        package_name: "Yang Bikin Kumat 50GB",
        package_expired_at: "2026-11-20",
        last_checked_at: (/* @__PURE__ */ new Date()).toISOString()
      }
    ];
  }
  let targetIndex = -1;
  if (cardIdOverride) {
    targetIndex = cards.findIndex((c) => c.id === cardIdOverride);
  }
  if (targetIndex === -1 && slotTypeTarget) {
    targetIndex = cards.findIndex((c) => c.slot_type === slotTypeTarget);
  }
  if (targetIndex === -1 && parsed.detectedProvider) {
    targetIndex = cards.findIndex(
      (c) => c.provider?.toLowerCase() === parsed.detectedProvider?.toLowerCase()
    );
  }
  if (targetIndex === -1) {
    targetIndex = cards.findIndex((c) => c.is_primary_data);
  }
  if (targetIndex === -1 && cards.length > 0) {
    targetIndex = 0;
  }
  const updatedCards = [...cards];
  const card = { ...updatedCards[targetIndex] };
  let didUpdate = false;
  if (parsed.quotaGb !== void 0) {
    card.quota_main_remaining_gb = parsed.quotaGb;
    if (parsed.quotaGb > (card.quota_main_total_gb || 0)) {
      card.quota_main_total_gb = Math.ceil(parsed.quotaGb);
    }
    didUpdate = true;
  }
  if (parsed.quotaBonusGb !== void 0) {
    card.quota_bonus_remaining_gb = parsed.quotaBonusGb;
    didUpdate = true;
  }
  if (parsed.pulsaAmount !== void 0) {
    card.pulsa_amount = parsed.pulsaAmount;
    didUpdate = true;
  }
  if (parsed.pulsaActiveUntil) {
    card.pulsa_active_until = parsed.pulsaActiveUntil;
    didUpdate = true;
  }
  if (parsed.packageExpiredAt) {
    card.package_expired_at = parsed.packageExpiredAt;
    didUpdate = true;
  }
  if (parsed.packageName) {
    card.package_name = parsed.packageName;
    didUpdate = true;
  }
  const q = Number(card.quota_main_remaining_gb || 0);
  const p = Number(card.pulsa_amount || 0);
  if (q <= 0) {
    card.status = "expired";
  } else if (q <= 2 || p < 5e3) {
    card.status = "warning";
  } else {
    card.status = "active";
  }
  card.last_checked_at = (/* @__PURE__ */ new Date()).toISOString();
  card.updated_at = (/* @__PURE__ */ new Date()).toISOString();
  updatedCards[targetIndex] = card;
  if (supabaseServerClient) {
    try {
      await supabaseServerClient.from("notes").upsert([
        {
          id: "mobile_networks_data_v1",
          title: "Mobile Network & SIM Cards Ledger",
          content: JSON.stringify(updatedCards),
          category: "MobileNetwork",
          tags: ["system", "mobile_network", "sim_card", "realtime"],
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        }
      ]);
      try {
        await supabaseServerClient.from("mobile_networks").upsert([
          {
            id: card.id,
            label: card.label,
            provider: card.provider,
            phone_number: card.phone_number,
            slot_type: card.slot_type,
            pulsa_amount: card.pulsa_amount,
            pulsa_active_until: card.pulsa_active_until,
            package_name: card.package_name,
            quota_main_remaining_gb: card.quota_main_remaining_gb,
            quota_main_total_gb: card.quota_main_total_gb,
            package_expired_at: card.package_expired_at,
            status: card.status,
            updated_at: card.updated_at
          }
        ]);
      } catch {
      }
    } catch (saveErr) {
      console.error("[SMS Webhook Sync Error]:", saveErr);
    }
  }
  const logEntry = {
    id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    sender: sender || "Unknown",
    rawText: rawText.slice(0, 300),
    parsedQuota: parsed.quotaGb,
    parsedPulsa: parsed.pulsaAmount,
    targetCardLabel: card.label,
    targetSlot: card.slot_type,
    provider: card.provider,
    status: didUpdate ? "success" : "ignored"
  };
  inMemoryState.mobileSmsLogs = [logEntry, ...inMemoryState.mobileSmsLogs || []].slice(0, 40);
  persistServerState();
  return {
    success: true,
    didUpdate,
    message: didUpdate ? `Kartu "${card.label}" berhasil diperbarui: Sisa Kuota ${card.quota_main_remaining_gb} GB, Pulsa Rp ${card.pulsa_amount.toLocaleString("id-ID")}` : "SMS diterima namun tidak ada kuota/pulsa baru yang terdeteksi",
    parsed,
    updatedCard: card,
    allCards: updatedCards
  };
}
app.post("/api/mobile-network/sms-webhook", async (req, res) => {
  try {
    const payload = {
      ...req.query,
      ...req.body
    };
    const result = await handleIncomingCellularSmsWebhook(payload);
    return res.status(200).json(result);
  } catch (err) {
    console.error("[SMS Webhook Error]:", err);
    return res.status(500).json({ success: false, error: err?.message || "Server error" });
  }
});
app.get("/api/mobile-network/sms-webhook", async (req, res) => {
  try {
    const payload = {
      ...req.query
    };
    const result = await handleIncomingCellularSmsWebhook(payload);
    return res.status(200).json(result);
  } catch (err) {
    console.error("[SMS Webhook GET Error]:", err);
    return res.status(500).json({ success: false, error: err?.message || "Server error" });
  }
});
app.post("/api/mobile-network/test-parse", (req, res) => {
  try {
    const { text, sender } = req.body;
    const parsed = parseIndonesianCellularSms(text || "", sender || "");
    return res.json({ success: true, parsed });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});
app.get("/api/mobile-network/sms-logs", (_req, res) => {
  return res.json({
    success: true,
    logs: inMemoryState.mobileSmsLogs || []
  });
});
app.post("/api/mobile-network/clear-logs", (_req, res) => {
  inMemoryState.mobileSmsLogs = [];
  persistServerState();
  return res.json({ success: true, message: "Log SMS webhook berhasil dibersihkan" });
});
async function startServer() {
  const server = http.createServer(app);
  const distPath = path.join(__dirname, "dist");
  const distIndexHtml = path.join(distPath, "index.html");
  const hasDist = fs.existsSync(distIndexHtml);
  const isProduction = process.env.NODE_ENV === "production" || hasDist;
  if (isProduction && hasDist) {
    console.log("[Server] Serving production build from:", distPath);
    app.use(express.static(distPath));
    app.get("*", (_req, res, next) => {
      res.sendFile(distIndexHtml, (err) => {
        if (err) {
          console.error("[Server] Error sending dist/index.html:", err);
          next(err);
        }
      });
    });
  } else {
    try {
      console.log("[Server] Starting in development mode with Vite middleware...");
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR === "true" ? false : { server },
          allowedHosts: true
        },
        appType: "spa"
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      console.error("[Server] Failed to initialize Vite, attempting static fallback:", viteErr);
      if (hasDist) {
        app.use(express.static(distPath));
        app.get("*", (_req, res) => res.sendFile(distIndexHtml));
      } else {
        const rootIndex = path.join(__dirname, "index.html");
        app.get("*", (_req, res) => {
          if (fs.existsSync(rootIndex)) {
            res.sendFile(rootIndex);
          } else {
            res.status(200).send("<!doctype html><html><body><h1>Command Center</h1></body></html>");
          }
        });
      }
    }
  }
  app.use((err, _req, res, _next) => {
    console.error("[Server] Internal server error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || "Terjadi kesalahan pada server" });
    }
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Command Center server running at http://0.0.0.0:${PORT}.`);
    startTelegramLongPolling().catch((e) => console.error("[Server Startup] Telegram polling error:", e));
  });
}
startServer();
