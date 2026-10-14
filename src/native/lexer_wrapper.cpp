#include "lexer_wrapper.hpp"
#include "tokens.hpp"
#include <sstream>
#include <fstream>
#include <cstdio>

Napi::FunctionReference LexerWrapper::constructor;

Napi::Object LexerWrapper::Init(Napi::Env env, Napi::Object exports) {
    Napi::Function func = DefineClass(env, "Lexer", {
        InstanceMethod<&LexerWrapper::Tokenize>("tokenize"),
        InstanceMethod<&LexerWrapper::TokenizeFile>("tokenizeFile"),
        InstanceMethod<&LexerWrapper::GetTokens>("getTokens"),
        InstanceMethod<&LexerWrapper::GetNonWhitespaceTokens>("getNonWhitespaceTokens"),
        InstanceMethod<&LexerWrapper::GetErrors>("getErrors"),
        InstanceMethod<&LexerWrapper::Reset>("reset"),
        
        StaticMethod<&LexerWrapper::TokenTypeToString>("tokenTypeToString"),
        StaticMethod<&LexerWrapper::GetTokenTypes>("getTokenTypes")
    });
    
    constructor = Napi::Persistent(func);
    constructor.SuppressDestruct();
    
    exports.Set("Lexer", func);
    
    return exports;
}

Napi::Object LexerWrapper::NewInstance(Napi::Env env) {
    return constructor.New({});
}

LexerWrapper::LexerWrapper(const Napi::CallbackInfo& info)
    : Napi::ObjectWrap<LexerWrapper>(info) {
    lexer_ = std::make_unique<Lexer>();
}

LexerWrapper::~LexerWrapper() = default;

void LexerWrapper::ClearState() {
    errors_.clear();
    tokenized_ = false;
    if (lexer_) {
        lexer_->reset();
    }
}

Napi::Value LexerWrapper::Reset(const Napi::CallbackInfo& info) {
    ClearState();
    return info.Env().Undefined();
}

Napi::Value LexerWrapper::Tokenize(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for source code")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string source = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    try {
        // Write source to a temporary file since Lexer::read_lines takes filename
        std::string tempFile = "/tmp/adl_lex_" + std::to_string(reinterpret_cast<uintptr_t>(this)) + ".adl";
        
        std::ofstream out(tempFile);
        if (!out.is_open()) {
            errors_.push_back("Failed to create temporary file for lexing");
            return Napi::Boolean::New(env, false);
        }
        out << source;
        out.close();
        
        lexer_->read_lines(tempFile, false);
        tokenized_ = true;
        
        std::remove(tempFile.c_str());
        
        return Napi::Boolean::New(env, errors_.empty());
        
    } catch (const LexingException& ex) {
        errors_.push_back(std::string("Lexer error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const std::exception& ex) {
        errors_.push_back(std::string("Exception: ") + ex.what());
        return Napi::Boolean::New(env, false);
    }
}

Napi::Value LexerWrapper::TokenizeFile(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument for file path")
            .ThrowAsJavaScriptException();
        return env.Null();
    }
    
    std::string filepath = info[0].As<Napi::String>().Utf8Value();
    
    ClearState();
    
    try {
        lexer_->read_lines(filepath, false);
        tokenized_ = true;
        return Napi::Boolean::New(env, errors_.empty());
        
    } catch (const LexingException& ex) {
        errors_.push_back(std::string("Lexer error: ") + ex.what());
        return Napi::Boolean::New(env, false);
        
    } catch (const std::exception& ex) {
        errors_.push_back(std::string("Exception: ") + ex.what());
        return Napi::Boolean::New(env, false);
    }
}

Napi::Object LexerWrapper::TokenToJS(Napi::Env env, PToken token) {
    Napi::Object obj = Napi::Object::New(env);
    
    if (!token) {
        obj.Set("type", Napi::Number::New(env, static_cast<int>(Token_type::LEXER_ERROR)));
        obj.Set("typeName", Napi::String::New(env, "NULL_TOKEN"));
        obj.Set("lexeme", Napi::String::New(env, ""));
        obj.Set("line", Napi::Number::New(env, 0));
        obj.Set("column", Napi::Number::New(env, 0));
        return obj;
    }
    
    obj.Set("type", Napi::Number::New(env, static_cast<int>(token->get_token_type())));
    obj.Set("typeName", Napi::String::New(env, token->get_token_type_as_string()));
    obj.Set("lexeme", Napi::String::New(env, token->get_lexeme()));
    obj.Set("line", Napi::Number::New(env, token->get_line()));
    obj.Set("column", Napi::Number::New(env, token->get_column()));
    
    return obj;
}

std::vector<PToken> LexerWrapper::CollectAllTokens() {
    std::vector<PToken> tokens;
    
    if (!tokenized_ || !lexer_) {
        return tokens;
    }
    
    // Use peek() to collect all tokens
    // peek(0) is current, peek(1) is next, etc.
    int i = 0;
    while (true) {
        PToken token = lexer_->peek(i);
        if (!token) {
            break;
        }
        tokens.push_back(token);
        if (token->get_token_type() == Token_type::END_OF_FILE) {
            break;
        }
        i++;
    }
    
    return tokens;
}

Napi::Value LexerWrapper::GetTokens(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!tokenized_) {
        return Napi::Array::New(env, 0);
    }
    
    std::vector<PToken> tokens = CollectAllTokens();
    Napi::Array result = Napi::Array::New(env, tokens.size());
    
    for (size_t i = 0; i < tokens.size(); i++) {
        result.Set(static_cast<uint32_t>(i), TokenToJS(env, tokens[i]));
    }
    
    return result;
}

Napi::Value LexerWrapper::GetNonWhitespaceTokens(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (!tokenized_) {
        return Napi::Array::New(env, 0);
    }
    
    std::vector<PToken> allTokens = CollectAllTokens();
    std::vector<PToken> filtered;
    
    for (const auto& token : allTokens) {
        if (token) {
            Token_type tt = token->get_token_type();
            if (tt != Token_type::SPACE && 
                tt != Token_type::NEWLINE && 
                tt != Token_type::COMMENT) {
                filtered.push_back(token);
            }
        }
    }
    
    Napi::Array result = Napi::Array::New(env, filtered.size());
    for (size_t i = 0; i < filtered.size(); i++) {
        result.Set(static_cast<uint32_t>(i), TokenToJS(env, filtered[i]));
    }
    
    return result;
}

Napi::Value LexerWrapper::GetErrors(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    Napi::Array result = Napi::Array::New(env, errors_.size());
    for (size_t i = 0; i < errors_.size(); i++) {
        result.Set(static_cast<uint32_t>(i), Napi::String::New(env, errors_[i]));
    }
    
    return result;
}

Napi::Value LexerWrapper::TokenTypeToString(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    
    if (info.Length() < 1 || !info[0].IsNumber()) {
        return Napi::String::New(env, "UNKNOWN");
    }
    
    int typeValue = info[0].As<Napi::Number>().Int32Value();
    
    // Create a temporary token to use its get_token_type_as_string method
    Token tempToken(static_cast<Token_type>(typeValue));
    return Napi::String::New(env, tempToken.get_token_type_as_string());
}

Napi::Value LexerWrapper::GetTokenTypes(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
    Napi::Object result = Napi::Object::New(env);
    
    // Use the TOKEN_LIST X-macro to export all Token_type enum values
#define EXPORT_TOKEN_TYPE(NAME) \
    result.Set(#NAME, Napi::Number::New(env, static_cast<int>(Token_type::NAME)));
    
    TOKEN_LIST(EXPORT_TOKEN_TYPE)
    
#undef EXPORT_TOKEN_TYPE
    
    return result;
}