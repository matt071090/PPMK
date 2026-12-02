package com.stem.cvppmk.docs;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Collections;
import java.util.Map;

/**
 * Mode Bandingkan di halaman dokumentasi: query halaman yang sama dijalankan ke DB SUMBER (read-only),
 * hasilnya berbentuk sama persis dengan /api/section/{halaman} supaya frontend bisa merender sumber dan tujuan
 * dengan render halaman yang sama.
 * <ul>
 *   <li>GET /api/compare/{halaman}?src=same:SCHEMA   hasil semua query halaman di DB sumber</li>
 *   <li>GET /api/compare/company-name?src=...        nama company sumber (OADM.CompnyName)</li>
 * </ul>
 * Daftar sumber yang boleh: sama dengan menu Setup (/api/setup/sources). Hanya baca, jadi tidak dikunci password Setup (beda dengan menu Setup).
 * Tidak ada tulis ke DB mana pun; koneksi sumber dibuka read-only oleh SetupController.openSource.
 */
@RestController
@RequestMapping("/api/compare")
public class CompareController {
    private static final Logger log = LoggerFactory.getLogger(CompareController.class);

    private final SetupController setup;
    private final AddonController addon;
    private final SetupAccessController setupAccess;
    private final boolean editable;
    private final String dsUrl;

    public CompareController(SetupController setup, AddonController addon, SetupAccessController setupAccess,
                             @Value("${docs.edit.enabled:true}") boolean editable,
                             @Value("${spring.datasource.url}") String dsUrl) {
        this.setup = setup;
        this.addon = addon;
        this.setupAccess = setupAccess;
        this.editable = editable;
        this.dsUrl = dsUrl;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<Map<String, String>> error(ResponseStatusException e) {
        return org.springframework.http.ResponseEntity.status(e.getStatus()).body(Collections.singletonMap("message", e.getReason()));
    }

    /**
     * Info untuk popover Bandingkan: tujuan (schema + host) dan daftar sumber yang boleh (sama dengan menu Setup).
     * host sumber di server yang sama = host tujuan; sumber server lain diambil dari url koneksinya (tanpa user/password).
     */
    @GetMapping("/info")
    public Map<String, Object> info() {
        Map<String, Object> s = setup.sources();
        String targetHost = hostOf(dsUrl);
        java.util.List<Map<String, Object>> list = new java.util.ArrayList<>();
        for (Object o : (java.util.List<?>) s.get("same")) {
            @SuppressWarnings("unchecked") Map<String, Object> m = (Map<String, Object>) o;
            Map<String, Object> r = new java.util.LinkedHashMap<>();
            r.put("id", m.get("id"));
            r.put("label", m.get("schema"));
            r.put("company", m.get("company"));
            r.put("host", targetHost);
            r.put("error", m.get("error"));
            list.add(r);
        }
        for (Object o : (java.util.List<?>) s.get("others")) {
            @SuppressWarnings("unchecked") Map<String, Object> m = (Map<String, Object>) o;
            Map<String, Object> r = new java.util.LinkedHashMap<>();
            r.put("id", m.get("id"));
            r.put("label", m.get("name"));
            r.put("host", hostOf("jdbc:sap://" + m.get("url")));
            list.add(r);
        }
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("target", s.get("target"));
        out.put("targetHost", targetHost);
        out.put("sources", list);
        return out;
    }

    private static String hostOf(String jdbcUrl) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^jdbc:sap://([^:/?]+)").matcher(jdbcUrl == null ? "" : jdbcUrl);
        return m.find() ? m.group(1) : "";
    }

    @GetMapping("/company-name")
    public Map<String, Object> companyName(@RequestParam String src) {
        try (Connection con = setup.openSource(src)) {
            JdbcTemplate j = new JdbcTemplate(new SingleConnectionDataSource(con, true));
            return Collections.singletonMap("name", j.queryForObject("SELECT \"CompnyName\" FROM OADM", String.class));
        } catch (SQLException | org.springframework.dao.DataAccessException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Sumber '" + src + "' gagal dibaca: " + e.getMessage());
        }
    }

    /** Isi objek add-on (bab 7) dari DB sumber: sama dengan /api/addon/data/{code}, tapi memakai koneksi sumber (read-only). */
    @GetMapping("/addon/{code:[A-Za-z0-9_]+}")
    public Map<String, Object> addonData(@PathVariable String code, @RequestParam String src) throws IOException {
        try (Connection con = setup.openSource(src)) {
            JdbcTemplate j = new JdbcTemplate(new SingleConnectionDataSource(con, true));
            UdfExpander u = new UdfExpander(j);
            return addon.dataFor(code, j, u, new SectionController(j, u, editable, setupAccess));
        } catch (SQLException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Sumber '" + src + "' gagal dibuka: " + e.getMessage());
        } catch (org.springframework.dao.DataAccessException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Sumber '" + src + "' gagal dibaca: " + e.getMostSpecificCause().getMessage());
        }
    }

    @GetMapping("/{name:[a-z0-9_-]+}")
    public Map<String, Object> section(@PathVariable String name, @RequestParam String src, javax.servlet.http.HttpServletRequest request) throws IOException {
        try (Connection con = setup.openSource(src)) {
            JdbcTemplate j = new JdbcTemplate(new SingleConnectionDataSource(con, true));
            // SectionController dipakai apa adanya dengan JdbcTemplate sumber: baca file query, perluas kolom UDF
            // dari CUFD sumber, jalankan, dan bungkus hasil/error per query persis seperti halaman tujuan.
            Map<String, Object> out = new SectionController(j, new UdfExpander(j), editable, setupAccess).section(name, request);
            log.debug("[compare:{}] sumber {} selesai", name, src);
            return out;
        } catch (SQLException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Sumber '" + src + "' gagal dibuka: " + e.getMessage());
        }
    }
}
