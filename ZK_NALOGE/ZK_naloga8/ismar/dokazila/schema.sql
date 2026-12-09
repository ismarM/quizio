--
-- PostgreSQL database dump
--

\restrict biSSfPHWTtWBniJ89npaKC2Vz0eUpEGeJuDf7nEgx5S6Wum8AtaMPBdYjEHppNY

-- Dumped from database version 16.13 (Debian 16.13-1.pgdg13+1)
-- Dumped by pg_dump version 16.13 (Debian 16.13-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: quizio; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA quizio;


--
-- Name: notify_leaderboard_update(); Type: FUNCTION; Schema: quizio; Owner: -
--

CREATE FUNCTION quizio.notify_leaderboard_update() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.time_taken IS NOT NULL) OR
     (TG_OP = 'UPDATE' AND OLD.time_taken IS NULL AND NEW.time_taken IS NOT NULL) THEN
    PERFORM pg_notify('leaderboard_update', NEW.tk_Quiz::text);
  END IF;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: Answer; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Answer" (
    id_answer integer NOT NULL,
    title text NOT NULL,
    tk_question integer NOT NULL,
    is_correct boolean NOT NULL
);


--
-- Name: Answer_id_answer_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."Answer" ALTER COLUMN id_answer ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."Answer_id_answer_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: Attempt; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Attempt" (
    id_attempt integer NOT NULL,
    start_time timestamp without time zone NOT NULL,
    time_taken time without time zone,
    tk_quiz integer NOT NULL,
    tk_user integer NOT NULL
);


--
-- Name: Attempt_Question; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Attempt_Question" (
    tk_attempt integer NOT NULL,
    tk_question integer NOT NULL,
    tk_answer integer NOT NULL
);


--
-- Name: Attempt_id_attempt_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."Attempt" ALTER COLUMN id_attempt ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."Attempt_id_attempt_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: Category; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Category" (
    id_category integer NOT NULL,
    name character varying(255) NOT NULL
);


--
-- Name: Category_id_category_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."Category" ALTER COLUMN id_category ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."Category_id_category_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: Question; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Question" (
    id_question integer NOT NULL,
    title text NOT NULL,
    value double precision NOT NULL,
    tk_quiz integer NOT NULL
);


--
-- Name: Question_id_question_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."Question" ALTER COLUMN id_question ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."Question_id_question_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: Quiz; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."Quiz" (
    id_quiz integer NOT NULL,
    title character varying(255) NOT NULL,
    time_limit interval NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    publish_date timestamp without time zone,
    tk_user integer NOT NULL,
    is_archived boolean DEFAULT false NOT NULL,
    tk_category integer,
    image_url character varying(512)
);


--
-- Name: Quiz_id_quiz_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."Quiz" ALTER COLUMN id_quiz ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."Quiz_id_quiz_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: User; Type: TABLE; Schema: quizio; Owner: -
--

CREATE TABLE quizio."User" (
    id_user integer NOT NULL,
    email character varying(255) NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    displayname character varying(45),
    language integer DEFAULT 0 NOT NULL,
    theme integer DEFAULT 0 NOT NULL,
    profile_picture character varying(255)
);


--
-- Name: User_id_user_seq; Type: SEQUENCE; Schema: quizio; Owner: -
--

ALTER TABLE quizio."User" ALTER COLUMN id_user ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME quizio."User_id_user_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: Answer Answer_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Answer"
    ADD CONSTRAINT "Answer_pkey" PRIMARY KEY (id_answer);


--
-- Name: Attempt_Question Attempt_Question_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt_Question"
    ADD CONSTRAINT "Attempt_Question_pkey" PRIMARY KEY (tk_attempt, tk_question);


--
-- Name: Attempt Attempt_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt"
    ADD CONSTRAINT "Attempt_pkey" PRIMARY KEY (id_attempt);


--
-- Name: Category Category_name_key; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Category"
    ADD CONSTRAINT "Category_name_key" UNIQUE (name);


--
-- Name: Category Category_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Category"
    ADD CONSTRAINT "Category_pkey" PRIMARY KEY (id_category);


--
-- Name: Question Question_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Question"
    ADD CONSTRAINT "Question_pkey" PRIMARY KEY (id_question);


--
-- Name: Quiz Quiz_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Quiz"
    ADD CONSTRAINT "Quiz_pkey" PRIMARY KEY (id_quiz);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id_user);


--
-- Name: Attempt attempt_user_quiz_unique; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt"
    ADD CONSTRAINT attempt_user_quiz_unique UNIQUE (tk_user, tk_quiz);


--
-- Name: User displayname_unique; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."User"
    ADD CONSTRAINT displayname_unique UNIQUE (displayname);


--
-- Name: User email_unique; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."User"
    ADD CONSTRAINT email_unique UNIQUE (email);


--
-- Name: Quiz title_unique; Type: CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Quiz"
    ADD CONSTRAINT title_unique UNIQUE (title);


--
-- Name: fk_answer_question1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_answer_question1_idx ON quizio."Answer" USING btree (tk_question);


--
-- Name: fk_attempt_answer_attempt1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_attempt_answer_attempt1_idx ON quizio."Attempt_Question" USING btree (tk_attempt);


--
-- Name: fk_attempt_answer_question1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_attempt_answer_question1_idx ON quizio."Attempt_Question" USING btree (tk_question);


--
-- Name: fk_attempt_question_answer1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_attempt_question_answer1_idx ON quizio."Attempt_Question" USING btree (tk_answer);


--
-- Name: fk_attempt_quiz1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_attempt_quiz1_idx ON quizio."Attempt" USING btree (tk_quiz);


--
-- Name: fk_attempt_user1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_attempt_user1_idx ON quizio."Attempt" USING btree (tk_user);


--
-- Name: fk_quiz_category1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_quiz_category1_idx ON quizio."Quiz" USING btree (tk_category);


--
-- Name: fk_quiz_user1_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_quiz_user1_idx ON quizio."Quiz" USING btree (tk_user);


--
-- Name: fk_vprasanje_kviz_idx; Type: INDEX; Schema: quizio; Owner: -
--

CREATE INDEX fk_vprasanje_kviz_idx ON quizio."Question" USING btree (tk_quiz);


--
-- Name: Attempt attempt_leaderboard_update_trigger; Type: TRIGGER; Schema: quizio; Owner: -
--

CREATE TRIGGER attempt_leaderboard_update_trigger AFTER INSERT OR UPDATE ON quizio."Attempt" FOR EACH ROW EXECUTE FUNCTION quizio.notify_leaderboard_update();


--
-- Name: Answer fk_answer_question1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Answer"
    ADD CONSTRAINT fk_answer_question1 FOREIGN KEY (tk_question) REFERENCES quizio."Question"(id_question) ON DELETE CASCADE;


--
-- Name: Attempt_Question fk_attempt_answer_attempt1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt_Question"
    ADD CONSTRAINT fk_attempt_answer_attempt1 FOREIGN KEY (tk_attempt) REFERENCES quizio."Attempt"(id_attempt) ON DELETE CASCADE;


--
-- Name: Attempt_Question fk_attempt_answer_question1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt_Question"
    ADD CONSTRAINT fk_attempt_answer_question1 FOREIGN KEY (tk_question) REFERENCES quizio."Question"(id_question) ON DELETE CASCADE;


--
-- Name: Attempt_Question fk_attempt_question_answer1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt_Question"
    ADD CONSTRAINT fk_attempt_question_answer1 FOREIGN KEY (tk_answer) REFERENCES quizio."Answer"(id_answer) ON DELETE CASCADE;


--
-- Name: Attempt fk_attempt_quiz1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt"
    ADD CONSTRAINT fk_attempt_quiz1 FOREIGN KEY (tk_quiz) REFERENCES quizio."Quiz"(id_quiz) ON DELETE CASCADE;


--
-- Name: Attempt fk_attempt_user1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Attempt"
    ADD CONSTRAINT fk_attempt_user1 FOREIGN KEY (tk_user) REFERENCES quizio."User"(id_user) ON DELETE CASCADE;


--
-- Name: Quiz fk_quiz_category1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Quiz"
    ADD CONSTRAINT fk_quiz_category1 FOREIGN KEY (tk_category) REFERENCES quizio."Category"(id_category) ON DELETE SET NULL;


--
-- Name: Quiz fk_quiz_user1; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Quiz"
    ADD CONSTRAINT fk_quiz_user1 FOREIGN KEY (tk_user) REFERENCES quizio."User"(id_user) ON DELETE CASCADE;


--
-- Name: Question fk_vprasanje_kviz; Type: FK CONSTRAINT; Schema: quizio; Owner: -
--

ALTER TABLE ONLY quizio."Question"
    ADD CONSTRAINT fk_vprasanje_kviz FOREIGN KEY (tk_quiz) REFERENCES quizio."Quiz"(id_quiz) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict biSSfPHWTtWBniJ89npaKC2Vz0eUpEGeJuDf7nEgx5S6Wum8AtaMPBdYjEHppNY

